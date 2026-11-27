import { Composition, Folder } from "remotion";
import { EpisodeComposition } from "./engine/EpisodeComposition";
import { FPS, HEIGHT, WIDTH } from "./engine/theme/tokens";
import { EPISODES } from "./generated/episodes";

export const RemotionRoot: React.FC = () => (
  <Folder name="episodes">
    {EPISODES.map((gen) => {
      const { episode, timeline } = gen.data;
      return (
        <Composition
          key={episode.slug}
          id={episode.slug}
          component={EpisodeComposition}
          durationInFrames={Math.ceil(timeline.duration * FPS)}
          fps={FPS}
          width={WIDTH}
          height={HEIGHT}
          defaultProps={{ slug: episode.slug, showSafeZones: false }}
        />
      );
    })}
  </Folder>
);
