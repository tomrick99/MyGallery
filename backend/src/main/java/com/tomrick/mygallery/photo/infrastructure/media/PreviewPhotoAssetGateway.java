package com.tomrick.mygallery.photo.infrastructure.media;

import com.tomrick.mygallery.photo.admin.application.InvalidUploadedAssetException;
import com.tomrick.mygallery.photo.admin.application.MediaProviderUnavailableException;
import com.tomrick.mygallery.photo.admin.domain.PhotoAssetGateway;
import com.tomrick.mygallery.photo.admin.domain.VerifiedPhotoAsset;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Profile;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Opt-in loopback provider for the memory preview. Image bytes never enter Spring. */
@Component
@Primary
@Profile("memory & local-preview & !prod & !postgres & !cloudinary")
final class PreviewPhotoAssetGateway implements PhotoAssetGateway {
    private final RestClient provider;

    PreviewPhotoAssetGateway(@Value("${preview.token}") String token) {
        if (token.length() < 32) throw new IllegalArgumentException("Missing preview token");
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2000);
        factory.setReadTimeout(5000);
        provider = RestClient.builder().baseUrl("http://127.0.0.1:8214")
                .requestFactory(factory).defaultHeader("Authorization", "Bearer " + token).build();
    }

    @Override
    public VerifiedPhotoAsset verifyPrivateImage(String publicId) {
        try {
            var asset = provider.get().uri("/asset?id={id}", publicId)
                    .retrieve().body(VerifiedPhotoAsset.class);
            if (asset == null) throw new InvalidUploadedAssetException();
            return asset;
        } catch (HttpClientErrorException.NotFound missing) {
            throw new InvalidUploadedAssetException();
        } catch (RestClientException unavailable) {
            throw new MediaProviderUnavailableException();
        }
    }

    @Override
    public AssetDeletionResult deletePrivateImage(String publicId) {
        try {
            provider.delete().uri("/asset?id={id}", publicId).retrieve().toBodilessEntity();
            return AssetDeletionResult.DELETED;
        } catch (HttpClientErrorException.NotFound missing) {
            return AssetDeletionResult.ALREADY_MISSING;
        } catch (RestClientException unavailable) {
            throw new MediaProviderUnavailableException();
        }
    }
}
