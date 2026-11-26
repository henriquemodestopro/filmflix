import { z } from 'zod';

/** Schemas tolerantes: campos opcionais da TMDB viram null; tipos errados falham. */
const str = z.string().nullish();
const num = z.number().nullish();

export const listItemSchema = z.object({
  id: z.number().int(),
  media_type: z.string().nullish(),
  title: str,
  name: str,
  original_title: str,
  original_name: str,
  overview: str,
  poster_path: str,
  backdrop_path: str,
  vote_average: num,
  vote_count: num,
  genre_ids: z.array(z.number()).nullish(),
  release_date: str,
  first_air_date: str,
  popularity: num,
  adult: z.boolean().nullish(),
});
export type TmdbListItem = z.infer<typeof listItemSchema>;

export const pagedSchema = z.object({
  page: z.number().int(),
  total_pages: z.number().int(),
  total_results: z.number().int(),
  results: z.array(listItemSchema),
});

export const genreListSchema = z.object({
  genres: z.array(z.object({ id: z.number().int(), name: z.string() })),
});

const videoSchema = z.object({
  key: z.string(),
  name: z.string(),
  site: z.string(),
  type: z.string(),
  official: z.boolean().nullish(),
  iso_639_1: str,
  published_at: str,
});

const creditsSchema = z.object({
  cast: z
    .array(
      z.object({ id: z.number(), name: z.string(), character: str, profile_path: str, order: num }),
    )
    .nullish(),
  crew: z.array(z.object({ id: z.number(), name: z.string(), job: str, department: str })).nullish(),
});

const episodeRefSchema = z
  .object({ season_number: z.number(), episode_number: z.number(), name: str, air_date: str })
  .nullish();

export const detailsSchema = z.object({
  id: z.number().int(),
  title: str,
  name: str,
  original_title: str,
  original_name: str,
  overview: str,
  tagline: str,
  poster_path: str,
  backdrop_path: str,
  vote_average: num,
  vote_count: num,
  popularity: num,
  release_date: str,
  first_air_date: str,
  last_air_date: str,
  runtime: num,
  episode_run_time: z.array(z.number()).nullish(),
  status: str,
  original_language: str,
  genres: z.array(z.object({ id: z.number(), name: z.string() })).nullish(),
  production_countries: z.array(z.object({ iso_3166_1: z.string(), name: z.string() })).nullish(),
  origin_country: z.array(z.string()).nullish(),
  created_by: z.array(z.object({ id: z.number(), name: z.string() })).nullish(),
  number_of_seasons: num,
  number_of_episodes: num,
  last_episode_to_air: episodeRefSchema,
  next_episode_to_air: episodeRefSchema,
  seasons: z
    .array(
      z.object({
        season_number: z.number(),
        name: str,
        episode_count: num,
        air_date: str,
        poster_path: str,
        overview: str,
      }),
    )
    .nullish(),
  credits: creditsSchema.nullish(),
  videos: z.object({ results: z.array(videoSchema) }).nullish(),
  recommendations: z.object({ results: z.array(listItemSchema) }).nullish(),
  similar: z.object({ results: z.array(listItemSchema) }).nullish(),
  release_dates: z
    .object({
      results: z.array(
        z.object({
          iso_3166_1: z.string(),
          release_dates: z.array(z.object({ certification: str, type: num })),
        }),
      ),
    })
    .nullish(),
  content_ratings: z
    .object({ results: z.array(z.object({ iso_3166_1: z.string(), rating: str })) })
    .nullish(),
});
export type TmdbDetails = z.infer<typeof detailsSchema>;

export const seasonSchema = z.object({
  season_number: z.number(),
  name: str,
  overview: str,
  air_date: str,
  poster_path: str,
  episodes: z
    .array(
      z.object({
        episode_number: z.number(),
        name: str,
        overview: str,
        air_date: str,
        runtime: num,
        still_path: str,
        vote_average: num,
      }),
    )
    .nullish(),
});

const providerEntry = z.object({
  provider_id: z.number(),
  provider_name: z.string(),
  logo_path: str,
  display_priority: num,
});

export const watchProvidersSchema = z.object({
  id: z.number().optional(),
  results: z.record(
    z.string(),
    z.object({
      link: str,
      flatrate: z.array(providerEntry).nullish(),
      free: z.array(providerEntry).nullish(),
      ads: z.array(providerEntry).nullish(),
      rent: z.array(providerEntry).nullish(),
      buy: z.array(providerEntry).nullish(),
    }),
  ),
});
export type TmdbWatchProviders = z.infer<typeof watchProvidersSchema>;

export const providerListSchema = z.object({
  results: z.array(
    z.object({
      provider_id: z.number(),
      provider_name: z.string(),
      logo_path: str,
      display_priority: num,
      display_priorities: z.record(z.string(), z.number()).nullish(),
    }),
  ),
});
