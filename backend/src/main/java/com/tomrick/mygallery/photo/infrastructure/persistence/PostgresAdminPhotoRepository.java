package com.tomrick.mygallery.photo.infrastructure.persistence;

import com.tomrick.mygallery.photo.admin.domain.AdminPhotoPage;
import com.tomrick.mygallery.photo.admin.domain.AdminPhotoCreate;
import com.tomrick.mygallery.photo.admin.domain.AdminPhotoRepository;
import com.tomrick.mygallery.photo.admin.domain.AdminPhotoUpdate;
import com.tomrick.mygallery.photo.admin.domain.DuplicatePhotoAssetException;
import com.tomrick.mygallery.photo.admin.domain.PhotoAssetIdentity;
import com.tomrick.mygallery.photo.domain.Photo;
import com.tomrick.mygallery.photo.infrastructure.media.PhotoImageUrlResolver;
import com.tomrick.mygallery.photo.infrastructure.media.PhotoImageUrlResolver.PhotoImageUrls;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import com.tomrick.mygallery.photo.admin.domain.BatchEdit;
import com.tomrick.mygallery.photo.admin.domain.PhotoFilter;
import com.tomrick.mygallery.photo.admin.domain.UploadInfo;
import com.tomrick.mygallery.photo.admin.application.AdminPhotoNotFoundException;
import com.tomrick.mygallery.collection.CollectionRepository;
import java.util.Set;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
@Profile("postgres")
@Transactional(readOnly = true)
public class PostgresAdminPhotoRepository implements AdminPhotoRepository {

    private static final Sort NEWEST_FIRST = Sort.by(
            Sort.Order.desc("takenAt"),
            Sort.Order.desc("id")
    );

    private final JpaPhotoEntityRepository entityRepository;
    private final CollectionRepository collections;
    private final PhotoImageUrlResolver imageUrlResolver;

    public PostgresAdminPhotoRepository(
            JpaPhotoEntityRepository entityRepository,
            PhotoImageUrlResolver imageUrlResolver,
            CollectionRepository collections
    ) {
        this.collections = collections;
        this.entityRepository = entityRepository;
        this.imageUrlResolver = imageUrlResolver;
    }

    @Override
    public boolean containsAll(Set<UUID> ids) {
        return entityRepository.countByIdIn(ids) == ids.size();
    }

    @Override
    public List<UploadInfo> inventory() {
        return entityRepository.inventory();
    }

    @Override
    @Transactional
    public void editBatch(BatchEdit edit) {
        int changed = entityRepository.editBatch(edit.photoIds(), edit.location(), edit.takenAt(),
                edit.camera(), edit.lens(), edit.featured(), edit.visibility() == null ? null : edit.visibility().name());
        if (changed != edit.photoIds().size()) throw new AdminPhotoNotFoundException();
    }

    @Override
    public AdminPhotoPage findPage(int page, int size, PhotoFilter filter) {
        var result = filter.equals(PhotoFilter.ALL)
                ? entityRepository.findAll(PageRequest.of(page, size, NEWEST_FIRST))
                : entityRepository.search(filter.q(), filter.visibility() == null ? null : filter.visibility().name(),
                        filter.featured(), filter.collectionId(), PageRequest.of(page, size));
        return new AdminPhotoPage(
                result.getContent().stream().map(this::toDomain).toList(),
                result.getTotalElements()
        );
    }

    @Override
    public Optional<Photo> findById(UUID id) {
        return entityRepository.findById(id).map(this::toDomain);
    }

    @Override
    public boolean existsByCloudinaryPublicId(String cloudinaryPublicId) {
        return entityRepository.existsByCloudinaryPublicId(cloudinaryPublicId);
    }

    @Override
    @Transactional
    public Photo create(AdminPhotoCreate create) {
        PhotoEntity entity = PhotoEntity.create(
                create.id(),
                create.title(),
                create.takenAt(),
                create.location(),
                create.cloudinaryPublicId(),
                create.width(),
                create.height(),
                create.featured(),
                create.visibility(),
                create.camera(),
                create.lens(),
                create.focalLengthMm(),
                create.aperture(),
                create.shutterSpeedSeconds(),
                create.iso(),
                create.description()
        );
        Photo photo;
        try {
            photo = toDomain(entityRepository.saveAndFlush(entity));
        } catch (DataIntegrityViolationException exception) {
            throw new DuplicatePhotoAssetException();
        }
        entityRepository.recordUpload(photo.id(), create.verifiedBytes(), create.fileHash(), create.visualHash());
        for (UUID id : create.collectionIds().stream().sorted().toList()) {
            collections.changeMembers(id, Set.of(photo.id()), true);
        }
        return photo;
    }

    @Override
    @Transactional
    public Optional<Photo> update(UUID id, Optional<AdminPhotoUpdate> metadata,
                                  java.util.Map<UUID, Boolean> changes) {
        return entityRepository.findById(id).map(entity -> {
            // Lock collections in the same order as upload creation.
            for (UUID collection : changes.keySet().stream().sorted().toList()) {
                collections.changeMembers(collection, Set.of(id), changes.get(collection));
            }
            metadata.ifPresent(update -> entity.updateMetadata(
                    update.title(),
                    update.takenAt(),
                    update.location(),
                    update.featured(),
                    update.visibility(),
                    update.camera(),
                    update.lens(),
                    update.focalLengthMm(),
                    update.aperture(),
                    update.shutterSpeedSeconds(),
                    update.iso(),
                    update.description()
            ));
            return toDomain(entity);
        });
    }

    @Override
    public Optional<PhotoAssetIdentity> findAssetIdentityByPhotoId(UUID id) {
        return entityRepository.findById(id)
                .map(entity -> new PhotoAssetIdentity(
                        entity.getId(),
                        entity.getCloudinaryPublicId()
                ));
    }

    @Override
    @Transactional
    public boolean deleteById(UUID id) {
        Optional<PhotoEntity> entity = entityRepository.findById(id);
        if (entity.isEmpty()) {
            return false;
        }
        entityRepository.delete(entity.orElseThrow());
        entityRepository.flush();
        return true;
    }

    private Photo toDomain(PhotoEntity entity) {
        PhotoImageUrls urls = imageUrlResolver.resolve(entity.getCloudinaryPublicId());

        return new Photo(
                entity.getId(),
                entity.getTitle(),
                entity.getTakenAt(),
                entity.getLocation(),
                entity.getWidth(),
                entity.getHeight(),
                entity.isFeatured(),
                entity.getVisibility(),
                urls.thumbnailUrl(),
                urls.cardUrl(),
                urls.displayUrl(),
                entity.getCamera(),
                entity.getLens(),
                entity.getFocalLength(),
                entity.getAperture(),
                entity.getShutterSpeed(),
                entity.getIso(),
                entity.getDescription()
        );
    }
}
