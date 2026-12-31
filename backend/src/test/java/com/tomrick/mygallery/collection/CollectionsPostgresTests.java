package com.tomrick.mygallery.collection;

import com.tomrick.mygallery.collection.CollectionRepository.Collection;
import com.tomrick.mygallery.photo.admin.application.AdminPhotoNotFoundException;
import com.tomrick.mygallery.photo.admin.domain.*;
import com.tomrick.mygallery.photo.application.PhotoQueryService;
import com.tomrick.mygallery.photo.domain.PhotoVisibility;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("postgres")
@EnabledIfEnvironmentVariable(named="GALLERY_TEST_PG_PORT", matches="[0-9]{4,5}")
class CollectionsPostgresTests {
    private static List<String> before;
    private static final String SNAPSHOT = "SELECT row_to_json(p)::text FROM photos p ORDER BY id";

    @DynamicPropertySource
    static void migrateFixture(DynamicPropertyRegistry registry) {
        String url = "jdbc:postgresql://127.0.0.1:" + System.getenv("GALLERY_TEST_PG_PORT") + "/gallery_disposable_test";
        var dataSource = new DriverManagerDataSource(url, "gallery_test", System.getenv("GALLERY_TEST_PG_PASSWORD"));
        var jdbc = new JdbcTemplate(dataSource);
        assertEquals(0, jdbc.queryForObject("SELECT count(*) FROM pg_tables WHERE schemaname='public'", Integer.class));
        Flyway.configure().dataSource(dataSource).target("4").load().migrate();
        jdbc.update("""
                INSERT INTO photos(id,title,taken_at,cloudinary_public_id,width,height,visibility,
                                   featured,camera,lens,focal_length,aperture,shutter_speed,iso,description)
                SELECT gen_random_uuid(), CASE WHEN n%3=0 THEN NULL ELSE 'Pier '||n END,
                       date '2024-06-01'+n, 'test/'||n, 3000, 2000,
                       CASE WHEN n%2=0 THEN 'PUBLIC' ELSE 'PRIVATE' END,
                       n%4=0,'Test camera','Prime',35.30,2.80,0.003123456,400,'Study'
                FROM generate_series(1,30) n
                """);
        before = jdbc.queryForList(SNAPSHOT, String.class);
        registry.add("spring.datasource.url", () -> url);
        registry.add("spring.datasource.username", () -> "gallery_test");
        registry.add("spring.datasource.password", () -> System.getenv("GALLERY_TEST_PG_PASSWORD"));
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired CollectionRepository collections;
    @Autowired AdminPhotoRepository admin;
    @Autowired PhotoQueryService photos;

    @Test
    void emptyCollectionWithoutDescriptionIsPublicOnlyAfterPublishing() {
        var id = UUID.randomUUID();
        var slug = "summer-2";
        collections.save(new Collection(id, "Summer", slug, null, 4, false, null, Set.of()), true);
        assertTrue(collections.list(true, slug).isEmpty());
        assertEquals(id, collections.list(false, slug).getFirst().id());

        var published = new Collection(id, "夏天", slug, null, 4, true, null, Set.of());
        collections.save(published, false);
        assertEquals(published, collections.list(true, slug).getFirst());
        assertThrows(CollectionRepository.Conflict.class, () -> collections.save(
                new Collection(UUID.randomUUID(), "Summer", slug, null, 5, true, null, Set.of()), true));
        assertEquals(List.of(published), collections.list(true, slug));
    }

    @Test
    void upgradePreservesExistingRowsAndCollectionOperationsNeverRewriteAssets() {
        assertEquals(before, jdbc.queryForList(SNAPSHOT, String.class));
        var mono = collections.list(true, "monochrome").getFirst();
        assertTrue(mono.photoIds().isEmpty());
        var other = new Collection(UUID.randomUUID(), "Test", "test", null, 2, true, null, Set.of());
        collections.save(other, true);
        var ids = Set.copyOf(jdbc.queryForList("SELECT id FROM photos", UUID.class));
        for (UUID id : List.of(mono.id(), other.id())) collections.changeMembers(id, ids, true);
        var cover = photos.findPublicByIds(ids).getFirst().id();
        collections.save(new Collection(mono.id(), "Mono", "monochrome", null, 0, true, cover, Set.of()), false);
        assertEquals(cover, collections.list(true, "monochrome").getFirst().coverPhotoId());
        assertEquals(15, photos.findPublicByIds(collections.list(true, "monochrome").getFirst().photoIds()).size());
        collections.changeMembers(mono.id(), Set.of(cover), false);
        assertNull(collections.list(true, "monochrome").getFirst().coverPhotoId());
        admin.update(cover, java.util.Optional.empty(), java.util.Map.of(mono.id(), true)).orElseThrow();
        assertThrows(CollectionRepository.Missing.class, () -> admin.update(cover, java.util.Optional.empty(),
                java.util.Map.of(mono.id(), false, UUID.fromString("70000000-0000-0000-0000-000000000000"), true)));
        assertTrue(collections.list(true, "monochrome").getFirst().photoIds().contains(cover));
        assertEquals(before, jdbc.queryForList(SNAPSHOT, String.class));
        collections.delete(mono.id());
        assertEquals(ids, collections.list(true, "test").getFirst().photoIds());
        assertEquals(before, jdbc.queryForList(SNAPSHOT, String.class));

        var filter = new PhotoFilter("camera", PhotoVisibility.PUBLIC, true, other.id());
        assertEquals(7, admin.findPage(1, 3, filter).totalElements());
        assertEquals(20, admin.findPage(0, 3, new PhotoFilter("pier", null, null, null)).totalElements());
        assertThrows(AdminPhotoNotFoundException.class, () -> admin.editBatch(
                new BatchEdit(Set.of(cover, UUID.randomUUID()), "Changed", null, null, null, null, null)));
        assertEquals(before, jdbc.queryForList(SNAPSHOT, String.class));
        admin.editBatch(new BatchEdit(Set.of(cover), "Changed", null, null, null, null, PhotoVisibility.PRIVATE));
        assertEquals("Changed", admin.findById(cover).orElseThrow().location());
        assertTrue(photos.findPublicByIds(Set.of(cover)).isEmpty());

        assertThrows(CollectionRepository.Missing.class, () -> admin.create(upload(mono.id())));
        assertEquals(30, admin.findPage(0, 1).totalElements());
        assertTrue(admin.inventory().isEmpty());
        var created = admin.create(upload(other.id()));
        assertTrue(collections.list(false, "test").getFirst().photoIds().contains(created.id()));
        assertEquals(new UploadInfo(created.id(), 8000L, "a".repeat(64), null), admin.inventory().getFirst());
    }

    private AdminPhotoCreate upload(UUID collectionId) {
        return new AdminPhotoCreate(UUID.randomUUID(), "test/verified", 800, 600, null, LocalDate.of(2023, 1, 1),
                null, false, PhotoVisibility.PUBLIC, null, null, null, null, null, null, null,
                8000L, "a".repeat(64), null, Set.of(collectionId));
    }
}
