package com.tomrick.mygallery.photo.admin.api.dto;

import com.tomrick.mygallery.photo.domain.PhotoVisibility;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

public record AdminPhotoUpdateRequest(
        @Size(max = 200) String title,
        @NotNull @PastOrPresent LocalDate takenAt,
        @Size(max = 200) String location,
        @NotNull Boolean featured,
        @NotNull PhotoVisibility visibility,
        @Size(max = 150) String camera,
        @Size(max = 200) String lens,
        @Positive BigDecimal focalLengthMm,
        @Positive BigDecimal aperture,
        @Positive BigDecimal shutterSpeedSeconds,
        @Positive Integer iso,
        @Size(max = 5000) String description,
        @Size(max = 100) Map<@NotNull UUID, @NotNull Boolean> collectionChanges,
        Boolean membershipsOnly
) {

    public AdminPhotoUpdateRequest {
        membershipsOnly = Boolean.TRUE.equals(membershipsOnly);
        if (collectionChanges == null) collectionChanges = Map.of();
        title = normalizeOptional(title);
        location = normalizeOptional(location);
        camera = normalizeOptional(camera);
        lens = normalizeOptional(lens);
        description = normalizeOptional(description);
    }

    private static String trim(String value) {
        return value == null ? null : value.trim();
    }

    private static String normalizeOptional(String value) {
        String trimmed = trim(value);
        return trimmed == null || trimmed.isEmpty() ? null : trimmed;
    }
}
