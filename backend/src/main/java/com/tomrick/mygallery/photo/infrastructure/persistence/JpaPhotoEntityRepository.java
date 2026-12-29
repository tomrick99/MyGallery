package com.tomrick.mygallery.photo.infrastructure.persistence;

import com.tomrick.mygallery.photo.domain.PhotoVisibility;
import org.springframework.data.jpa.repository.JpaRepository;

import com.tomrick.mygallery.photo.admin.domain.UploadInfo;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.NativeQuery;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import java.time.LocalDate;
import java.util.Set;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface JpaPhotoEntityRepository extends JpaRepository<PhotoEntity, UUID> {

    List<PhotoEntity> findAllByVisibilityOrderByTakenAtDescIdDesc(PhotoVisibility visibility);

    Optional<PhotoEntity> findByIdAndVisibility(UUID id, PhotoVisibility visibility);

    List<PhotoEntity> findByVisibilityAndIdIn(PhotoVisibility visibility, java.util.Set<UUID> ids);

    long countByIdIn(Set<UUID> ids);

    String FILTER = """
            FROM photos p
            WHERE (cast(:visibility as text) IS NULL OR p.visibility=:visibility)
              AND (cast(:featured as boolean) IS NULL OR p.featured=:featured)
              AND (cast(:collectionId as uuid) IS NULL OR EXISTS (
                  SELECT 1 FROM collection_photos m WHERE m.photo_id=p.id AND m.collection_id=:collectionId))
              AND strpos(lower(concat_ws(' ', p.title, p.location, p.camera, p.lens, p.description,
                  p.taken_at, p.id)), lower(:term)) > 0
            """;

    @NativeQuery(value="SELECT p.* " + FILTER + " ORDER BY p.taken_at DESC, p.id DESC",
            countQuery="SELECT count(*) " + FILTER)
    Page<PhotoEntity> search(String term, String visibility, Boolean featured, UUID collectionId, Pageable pageable);

    @Modifying
    @NativeQuery("""
            UPDATE photos SET location=coalesce(:location,location), taken_at=coalesce(:takenAt,taken_at),
              camera=coalesce(:camera,camera), lens=coalesce(:lens,lens),
              featured=coalesce(:featured,featured), visibility=coalesce(:visibility,visibility),
              updated_at=current_timestamp WHERE id IN (:ids)
            """)
    int editBatch(Set<UUID> ids, String location, LocalDate takenAt, String camera, String lens,
                  Boolean featured, String visibility);

    @Modifying
    @NativeQuery("""
            INSERT INTO photo_upload_info(photo_id,verified_bytes,file_hash,visual_hash)
            VALUES (:id,:bytes,:fileHash,:visualHash)
            """)
    void recordUpload(UUID id, long bytes, String fileHash, String visualHash);

    @NativeQuery("SELECT photo_id, verified_bytes, file_hash, visual_hash FROM photo_upload_info ORDER BY photo_id")
    List<UploadInfo> inventory();

    boolean existsByCloudinaryPublicId(String cloudinaryPublicId);
}
