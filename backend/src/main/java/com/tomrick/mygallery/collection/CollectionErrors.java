package com.tomrick.mygallery.collection;

import java.util.Map;
import org.springframework.core.annotation.Order;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice(assignableTypes = CollectionController.class)
@Order(0)
class CollectionErrors {
    @ExceptionHandler({MethodArgumentNotValidException.class, HttpMessageNotReadableException.class,
            MethodArgumentTypeMismatchException.class})
    ResponseEntity<?> invalid() { return error(400, "VALIDATION_FAILED"); }

    @ExceptionHandler(CollectionRepository.Missing.class)
    ResponseEntity<?> missing() { return error(404, "NOT_FOUND"); }

    @ExceptionHandler(CollectionRepository.Conflict.class)
    ResponseEntity<?> conflict() { return error(409, "COLLECTION_CONFLICT"); }

    private ResponseEntity<?> error(int status, String code) {
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore()).body(Map.of("code", code));
    }
}
