package com.tomrick.mygallery.music;

import java.util.UUID;

record Track(UUID id, String title, String artist, boolean enabled, boolean ready) {}
