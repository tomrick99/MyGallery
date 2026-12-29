package com.tomrick.mygallery.collection;

import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
@Profile("postgres")
public class PostgresCollectionRepository implements CollectionRepository {
    private final JdbcClient db;

    public PostgresCollectionRepository(JdbcClient db) {
        this.db = db;
    }

    public List<Collection> list(boolean publishedOnly, String slug) {
        return db.sql("""
                SELECT c.*, array_remove(array_agg(m.photo_id), NULL) members,
                       (array_agg(m.photo_id) FILTER (WHERE m.is_cover))[1] cover
                FROM collections c LEFT JOIN collection_photos m ON c.id=m.collection_id
                WHERE (NOT :publishedOnly OR c.published)
                  AND (:slug='' OR c.slug=:slug)
                GROUP BY c.id ORDER BY c.sort_order, c.slug
                """).param("publishedOnly", publishedOnly).param("slug", slug == null ? "" : slug)
                .query((rs, row) -> new Collection(rs.getObject("id", UUID.class),
                        rs.getString("name"), rs.getString("slug"), rs.getString("description"),
                        rs.getInt("sort_order"), rs.getBoolean("published"),
                        rs.getObject("cover", UUID.class), Set.of((UUID[]) rs.getArray("members").getArray())))
                .list();
    }

    @Transactional
    public void save(Collection c, boolean create) {
        try {
            int count = db.sql(create
                    ? "INSERT INTO collections(name,slug,description,sort_order,published,id) VALUES (?,?,?,?,?,?)"
                    : "UPDATE collections SET name=?,slug=?,description=?,sort_order=?,published=? WHERE id=?")
                    .params(c.name(), c.slug(), c.description(), c.sortOrder(), c.published(), c.id()).update();
            if (count == 0) throw new Missing();
            db.sql("UPDATE collection_photos SET is_cover=false WHERE collection_id=? AND is_cover")
                    .param(c.id()).update();
            if (c.coverPhotoId() != null && db.sql("""
                    UPDATE collection_photos SET is_cover=true WHERE collection_id=? AND photo_id=?
                    """).params(c.id(), c.coverPhotoId()).update() != 1) throw new Conflict();
        } catch (DataIntegrityViolationException ex) {
            throw new Conflict();
        }
    }

    public boolean delete(UUID id) {
        return db.sql("DELETE FROM collections WHERE id=?").param(id).update() == 1;
    }

    @Transactional
    public void changeMembers(UUID id, Set<UUID> ids, boolean add) {
        if (db.sql("SELECT id FROM collections WHERE id=? FOR UPDATE").param(id)
                .query(UUID.class).optional().isEmpty()) throw new Missing();
        if (add) {
            int count = db.sql("SELECT count(*) FROM photos WHERE id IN (:ids)")
                    .param("ids", ids).query(Integer.class).single();
            if (count != ids.size()) throw new Missing();
            db.sql("""
                    INSERT INTO collection_photos(collection_id,photo_id)
                    SELECT :id,id FROM photos WHERE id IN (:ids) ON CONFLICT DO NOTHING
                    """).param("id", id).param("ids", ids).update();
        } else {
            db.sql("DELETE FROM collection_photos WHERE collection_id=:id AND photo_id IN (:ids)")
                    .param("id", id).param("ids", ids).update();
        }
    }
}
