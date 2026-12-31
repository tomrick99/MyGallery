package com.tomrick.mygallery.collection;

import com.tomrick.mygallery.collection.CollectionRepository.Collection;
import com.tomrick.mygallery.photo.admin.domain.AdminPhotoRepository;
import com.tomrick.mygallery.photo.api.dto.PhotoSummaryResponse;
import com.tomrick.mygallery.photo.application.PhotoQueryService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1")
public class CollectionController {
    private final CollectionRepository collections;
    private final PhotoQueryService photos;
    private final AdminPhotoRepository library;

    public CollectionController(CollectionRepository collections, PhotoQueryService photos, AdminPhotoRepository library) {
        this.collections = collections;
        this.photos = photos;
        this.library = library;
    }

    record Summary(String name, String slug, String description, int photoCount, PhotoSummaryResponse cover) {}
    record Exhibition(String name, String slug, String description, List<PhotoSummaryResponse> photos) {}

    @GetMapping("/collections")
    ResponseEntity<List<Summary>> index() {
        var published = collections.list(true, null);
        var ids = published.stream().flatMap(c -> c.photoIds().stream()).collect(Collectors.toSet());
        var visible = photos.findPublicByIds(ids);
        return ok(published.stream().map(c -> {
            var members = visible.stream().filter(p -> c.photoIds().contains(p.id())).toList();
            var cover = members.stream().filter(p -> p.id().equals(c.coverPhotoId())).findFirst()
                    .orElse(members.isEmpty() ? null : members.getFirst());
            return new Summary(c.name(), c.slug(), c.description(), members.size(), cover);
        }).toList());
    }

    @GetMapping("/collections/{slug}")
    ResponseEntity<Exhibition> detail(@PathVariable String slug) {
        if (slug.isBlank() || slug.length() > 100) throw new CollectionRepository.Missing();
        var c = collections.list(true, slug).stream().findFirst().orElseThrow(CollectionRepository.Missing::new);
        return ok(new Exhibition(c.name(), c.slug(), c.description(), photos.findPublicByIds(c.photoIds())));
    }

    record Edit(@NotBlank @Size(max=120) String name,
                @NotBlank @Size(max=100) @Pattern(regexp="[a-z0-9]+(-[a-z0-9]+)*") String slug,
                @Size(max=2000) String description,
                @NotNull @Min(0) @Max(999999) Integer sortOrder,
                @NotNull Boolean published, UUID coverPhotoId) {
        Collection entry(UUID id) {
            return new Collection(id, name.strip(), slug, description == null ? null : description.strip(),
                    sortOrder, published, coverPhotoId, Set.of());
        }
    }

    record Membership(@NotEmpty @Size(max=100) Set<@NotNull UUID> photoIds, @NotNull Boolean add) {}

    @GetMapping("/admin/collections")
    ResponseEntity<List<Collection>> manage() {
        return ok(collections.list(false, null));
    }

    @PostMapping("/admin/collections")
    ResponseEntity<Map<String, UUID>> create(@Valid @RequestBody Edit input) {
        UUID id = UUID.randomUUID();
        collections.save(input.entry(id), true);
        return ResponseEntity.status(201).cacheControl(CacheControl.noStore()).body(Map.of("id", id));
    }

    @PutMapping("/admin/collections/{id}")
    ResponseEntity<Void> update(@PathVariable UUID id, @Valid @RequestBody Edit input) {
        collections.save(input.entry(id), false);
        return done();
    }

    @PutMapping("/admin/collections/{id}/members")
    ResponseEntity<Void> members(@PathVariable UUID id, @Valid @RequestBody Membership input) {
        if (input.add() && !library.containsAll(input.photoIds())) {
            throw new CollectionRepository.Missing();
        }
        collections.changeMembers(id, input.photoIds(), input.add());
        return done();
    }

    @DeleteMapping("/admin/collections/{id}")
    ResponseEntity<Void> delete(@PathVariable UUID id) {
        if (!collections.delete(id)) throw new CollectionRepository.Missing();
        return done();
    }

    private static <T> ResponseEntity<T> ok(T value) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(value);
    }

    private static ResponseEntity<Void> done() {
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
}
