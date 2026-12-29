package com.tomrick.mygallery.photo.admin.domain;

import com.tomrick.mygallery.photo.domain.PhotoVisibility;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

public record BatchEdit(Set<UUID> photoIds, String location, LocalDate takenAt, String camera,
                        String lens, Boolean featured, PhotoVisibility visibility) {}
