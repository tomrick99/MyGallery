package com.tomrick.mygallery.photo.admin.domain;

import com.tomrick.mygallery.photo.domain.Photo;

import java.util.Optional;
import java.util.UUID;

public interface AdminPhotoRepository {

    default AdminPhotoPage findPage(int page, int size) {
        return findPage(page, size, PhotoFilter.ALL);
    }

    AdminPhotoPage findPage(int page, int size, PhotoFilter filter);

    void editBatch(BatchEdit edit);

    java.util.List<UploadInfo> inventory();

    default boolean containsAll(java.util.Set<UUID> ids) {
        return ids.stream().allMatch(id -> findAssetIdentityByPhotoId(id).isPresent());
    }

    Optional<Photo> findById(UUID id);

    boolean existsByCloudinaryPublicId(String cloudinaryPublicId);

    Photo create(AdminPhotoCreate create);

    default Optional<Photo> update(UUID id, AdminPhotoUpdate update) {
        return update(id, Optional.of(update), java.util.Map.of());
    }

    Optional<Photo> update(UUID id, Optional<AdminPhotoUpdate> metadata,
                           java.util.Map<UUID, Boolean> collectionChanges);

    Optional<PhotoAssetIdentity> findAssetIdentityByPhotoId(UUID id);

    boolean deleteById(UUID id);
}
