package com.tomrick.mygallery.photo.admin.domain;

import java.util.UUID;

public record UploadInfo(UUID photoId, long verifiedBytes, String fileHash, String visualHash) {}
