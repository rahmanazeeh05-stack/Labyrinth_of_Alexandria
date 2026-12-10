package labyrinth.api;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import labyrinth.api.dto.GameStateDto;
import labyrinth.facade.GameFacade;
import labyrinth.facade.GameFinishedException;
import labyrinth.facade.GameRegistry;
import labyrinth.facade.IllegalMoveException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import labyrinth.domain.model.Direction;
import org.mockito.Mockito;

@WebMvcTest({GameController.class, MazeController.class, LevelController.class})
class GameApiTest {

    private static final String START_BODY =
            "{\"playerName\":\"jana\",\"mazeId\":\"catacombs\",\"level\":\"EASY\",\"seed\":7}";

    @Autowired
    private MockMvc mvc;

    @MockBean
    private GameFacade facade;

    private static GameFacade realFacade() {
        return new GameFacade(GameRegistry.getInstance(),
                labyrinth.domain.strategy.LevelStrategyFactory.withDefaultLevels());
    }

    @Test
    void wrongHttpMethodKeepsItsStatusAndTheStructuredBody() throws Exception {
        mvc.perform(get("/api/games/g1/moves"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status", is(405)))
                .andExpect(jsonPath("$.error", is("METHOD_NOT_ALLOWED")));
    }

    @Test
    void unknownLevelIs400() throws Exception {
        Mockito.when(facade.startGame("jana", "catacombs", "EASY", 7L))
                .thenThrow(new labyrinth.facade.UnknownLevelException("EASY", java.util.Set.of("HARD")));
        mvc.perform(post("/api/games").contentType(MediaType.APPLICATION_JSON).content(START_BODY))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", is("UNKNOWN_LEVEL")));
    }

    @Test
    void listLevelsReturnsTheIdsInOrder() throws Exception {
        Mockito.when(facade.listLevels()).thenReturn(java.util.List.of("EASY", "MEDIUM", "HARD"));
        mvc.perform(get("/api/levels"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[0]", is("EASY")))
                .andExpect(jsonPath("$[2]", is("HARD")));
    }

    @Test
    void listMazesReturnsCatalogue() throws Exception {
        Mockito.when(facade.listMazes()).thenReturn(realFacade().listMazes());
        mvc.perform(get("/api/mazes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].id", is("catacombs")));
    }

    @Test
    void startReturns201WithLocationAndDelegatesToFacade() throws Exception {
        GameFacade real = realFacade();
        GameStateDto state = real.startGame("jana", "catacombs", "EASY", 7L);
        Mockito.when(facade.startGame("jana", "catacombs", "EASY", 7L)).thenReturn(state);
        mvc.perform(post("/api/games").contentType(MediaType.APPLICATION_JSON).content(START_BODY))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "/api/games/" + state.gameId()))
                .andExpect(jsonPath("$.status", is("IN_PROGRESS")))
                .andExpect(jsonPath("$.hero.lives", is(3)))
                .andExpect(jsonPath("$.hud.level", is("EASY")))
                .andExpect(jsonPath("$.score").value(org.hamcrest.Matchers.nullValue()));
        Mockito.verify(facade).startGame("jana", "catacombs", "EASY", 7L);
    }

    @Test
    void invalidStartBodyIs400WithStructuredError() throws Exception {
        mvc.perform(post("/api/games").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"playerName\":\"\",\"mazeId\":\"m\",\"level\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.error", is("INVALID_REQUEST")))
                .andExpect(jsonPath("$.timestamp").exists());
    }

    @Test
    void badDirectionIs400() throws Exception {
        mvc.perform(post("/api/games/g1/moves").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"direction\":\"NORTH\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", is("MALFORMED_REQUEST")));
    }

    @Test
    void missingDirectionIs400() throws Exception {
        mvc.perform(post("/api/games/g1/moves").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", is("INVALID_REQUEST")));
    }

    @Test
    void illegalMoveIs400() throws Exception {
        Mockito.when(facade.move("g1", Direction.UP)).thenThrow(new IllegalMoveException("wall"));
        mvc.perform(post("/api/games/g1/moves").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"direction\":\"UP\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", is("ILLEGAL_MOVE")));
    }

    @Test
    void finishedGameIs409() throws Exception {
        Mockito.when(facade.move("g1", Direction.UP)).thenThrow(new GameFinishedException("g1"));
        mvc.perform(post("/api/games/g1/moves").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"direction\":\"UP\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status", is(409)))
                .andExpect(jsonPath("$.error", is("GAME_FINISHED")));
    }

    @Test
    void unknownGameIs404ForEveryEndpoint() throws Exception {
        var notFound = new labyrinth.facade.GameNotFoundException("zzz");
        Mockito.when(facade.getGame("zzz")).thenThrow(notFound);
        Mockito.when(facade.getHud("zzz")).thenThrow(notFound);
        Mockito.when(facade.restart("zzz")).thenThrow(notFound);
        Mockito.doThrow(notFound).when(facade).delete("zzz");
        mvc.perform(get("/api/games/zzz")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error", is("GAME_NOT_FOUND")));
        mvc.perform(get("/api/games/zzz/hud")).andExpect(status().isNotFound());
        mvc.perform(post("/api/games/zzz/restart")).andExpect(status().isNotFound());
        mvc.perform(delete("/api/games/zzz")).andExpect(status().isNotFound());
    }

    @Test
    void unknownMazeIs404() throws Exception {
        Mockito.when(facade.startGame("jana", "catacombs", "EASY", 7L))
                .thenThrow(new labyrinth.facade.MazeNotFoundException("catacombs"));
        mvc.perform(post("/api/games").contentType(MediaType.APPLICATION_JSON).content(START_BODY))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error", is("MAZE_NOT_FOUND")));
    }

    @Test
    void unexpectedFailureIs500WithoutStackTrace() throws Exception {
        Mockito.when(facade.getGame("g1")).thenThrow(new IllegalStateException("secret internals"));
        mvc.perform(get("/api/games/g1"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.error", is("INTERNAL_ERROR")))
                .andExpect(content().string(not(containsString("secret internals"))))
                .andExpect(content().string(not(containsString("at com."))));
    }

    @Test
    void deleteReturns204AndRestartAndHudDelegate() throws Exception {
        GameFacade real = realFacade();
        GameStateDto state = real.startGame("jana", "catacombs", "EASY", null);
        Mockito.when(facade.restart("g1")).thenReturn(state);
        Mockito.when(facade.getHud("g1")).thenReturn(state.hud());
        Mockito.when(facade.getGame("g1")).thenReturn(state);
        Mockito.when(facade.move("g1", Direction.DOWN)).thenReturn(state);
        mvc.perform(post("/api/games/g1/restart")).andExpect(status().isOk());
        mvc.perform(get("/api/games/g1/hud")).andExpect(status().isOk())
                .andExpect(jsonPath("$.bearingDeg", is(state.hud().bearingDeg())));
        mvc.perform(get("/api/games/g1")).andExpect(status().isOk());
        mvc.perform(post("/api/games/g1/moves").contentType(MediaType.APPLICATION_JSON)
                .content("{\"direction\":\"DOWN\"}")).andExpect(status().isOk());
        mvc.perform(delete("/api/games/g1")).andExpect(status().isNoContent());
        Mockito.verify(facade).delete("g1");
    }
}
