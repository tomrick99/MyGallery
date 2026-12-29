package com.tomrick.mygallery.photo.admin.api.dto;

import com.tomrick.mygallery.photo.admin.domain.BatchEdit;
import com.tomrick.mygallery.photo.domain.PhotoVisibility;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

public record BatchEditRequest(@NotEmpty @Size(max=100) Set<@NotNull UUID> photoIds,
                               @Size(max=200) String location, @PastOrPresent LocalDate takenAt,
                               @Size(max=150) String camera, @Size(max=200) String lens,
                               Boolean featured, PhotoVisibility visibility) {
    private static String clean(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }

    @AssertTrue
    public boolean isChangePresent() {
        return clean(location) != null || takenAt != null || clean(camera) != null ||
                clean(lens) != null || featured != null || visibility != null;
    }

    public BatchEdit toEdit() {
        return new BatchEdit(photoIds, clean(location), takenAt, clean(camera), clean(lens), featured, visibility);
    }
}
