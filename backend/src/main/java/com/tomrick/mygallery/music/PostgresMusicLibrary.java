package com.tomrick.mygallery.music;

import java.util.List;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@Profile("postgres")
class PostgresMusicLibrary implements MusicLibrary {
    private final JdbcClient db;
    PostgresMusicLibrary(JdbcClient db) { this.db = db; }

    public UUID assigned(java.time.LocalDate date) {
        return db.sql("select track_id from daily_soundtrack where play_date=?")
                .param(date).query(UUID.class).optional().orElse(null);
    }
    public boolean assign(java.time.LocalDate date, UUID id) {
        return db.sql("""
                insert into daily_soundtrack(play_date,track_id)
                select ?,id from music_tracks where id=? and enabled and ready
                on conflict(play_date) do update set track_id=excluded.track_id
                """).params(date, id).update() == 1;
    }
    public void clear(java.time.LocalDate date) {
        db.sql("delete from daily_soundtrack where play_date=?").param(date).update();
    }
    public List<Track> list() {
        return db.sql("select id,title,artist,enabled,ready from music_tracks order by id")
                .query(Track.class).list();
    }
    public boolean add(Track t) {
        return db.sql("insert into music_tracks(id,title,artist,enabled,ready) values (?,?,?,?,?) on conflict do nothing")
                .params(t.id(), t.title(), t.artist(), t.enabled(), t.ready()).update() == 1;
    }
    public boolean finish(Track t) { return replace(t, false); }
    public boolean update(Track t) { return replace(t, true); }
    private boolean replace(Track t, boolean expectedReady) {
        return db.sql("update music_tracks set title=?,artist=?,enabled=?, ready=true where id=? and ready=?")
                .params(t.title(), t.artist(), t.enabled(), t.id(), expectedReady).update() == 1;
    }
    public boolean remove(UUID id) {
        return db.sql("delete from music_tracks where id=?").param(id).update() == 1;
    }
}
