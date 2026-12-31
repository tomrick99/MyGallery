package com.tomrick.mygallery.photo.admin.domain;

import com.tomrick.mygallery.photo.domain.PhotoVisibility;
import java.util.UUID;

public record PhotoFilter(String q, PhotoVisibility visibility, Boolean featured, UUID collectionId) {
    public static final PhotoFilter ALL = new PhotoFilter("", null, null, null);
}
