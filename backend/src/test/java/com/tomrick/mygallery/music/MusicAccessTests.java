package com.tomrick.mygallery.music;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class MusicAccessTests {
    @Autowired MockMvc mvc;

    @Test
    void aGuestWithCsrfStillCannotReadOrWriteTheLibrary() throws Exception {
        var csrf = mvc.perform(get("/api/v1/admin/csrf")).andReturn();
        var token = csrf.getResponse().getContentAsString();
        var session = (MockHttpSession) csrf.getRequest().getSession();
        mvc.perform(get("/api/v1/admin/music").session(session)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/admin/music/upload").session(session)
                        .header((String) JsonPath.read(token, "$.headerName"), (String) JsonPath.read(token, "$.token"))
                        .contentType("application/json").content("{}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/admin/music/upload").session(session))
                .andExpect(status().isForbidden());
    }
}
