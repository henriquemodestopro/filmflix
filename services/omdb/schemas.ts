import { z } from 'zod';

/** OMDb usa "N/A" para campos ausentes — tratado nos mappers. */
const str = z.string().optional();

export const omdbErrorSchema = z.object({ Response: z.literal('False'), Error: z.string().optional() });

export const omdbSearchItemSchema = z.object({
  Title: z.string(),
  Year: str,
  imdbID: z.string(),
  Type: z.string(),
  Poster: str,
});

export const omdbSearchSchema = z.object({
  Response: z.literal('True'),
  Search: z.array(omdbSearchItemSchema),
  totalResults: z.string().optional(),
});

export const omdbRatingSchema = z.object({ Source: z.string(), Value: z.string() });

export const omdbDetailsSchema = z.object({
  Response: z.literal('True'),
  Title: z.string(),
  Year: str,
  Rated: str,
  Released: str,
  Runtime: str,
  Genre: str,
  Director: str,
  Writer: str,
  Actors: str,
  Plot: str,
  Language: str,
  Country: str,
  Awards: str,
  Poster: str,
  Ratings: z.array(omdbRatingSchema).optional(),
  Metascore: str,
  imdbRating: str,
  imdbVotes: str,
  imdbID: z.string(),
  Type: z.string(),
  totalSeasons: str,
  DVD: str,
  BoxOffice: str,
  Production: str,
  Website: str,
});

export const omdbSeasonSchema = z.object({
  Response: z.literal('True'),
  Title: str,
  Season: str,
  totalSeasons: str,
  Episodes: z
    .array(
      z.object({
        Title: str,
        Released: str,
        Episode: z.string(),
        imdbRating: str,
        imdbID: str,
      }),
    )
    .default([]),
});

export type OmdbSearchItem = z.infer<typeof omdbSearchItemSchema>;
export type OmdbDetails = z.infer<typeof omdbDetailsSchema>;
export type OmdbSeason = z.infer<typeof omdbSeasonSchema>;
