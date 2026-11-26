-- Dados de referência (não fictícios): países, idiomas, categorias editoriais e
-- configurações padrão seguras (anúncios desligados).

insert into public.countries (code, name_pt, name_en) values
  ('BR', 'Brasil', 'Brazil'), ('US', 'Estados Unidos', 'United States'), ('PT', 'Portugal', 'Portugal'),
  ('ES', 'Espanha', 'Spain'), ('MX', 'México', 'Mexico'), ('GB', 'Reino Unido', 'United Kingdom'),
  ('FR', 'França', 'France'), ('DE', 'Alemanha', 'Germany'), ('CA', 'Canadá', 'Canada'),
  ('AU', 'Austrália', 'Australia'), ('IT', 'Itália', 'Italy'), ('AR', 'Argentina', 'Argentina'),
  ('JP', 'Japão', 'Japan'), ('KR', 'Coreia do Sul', 'South Korea'), ('IN', 'Índia', 'India')
on conflict (code) do nothing;

insert into public.languages (code, name_pt, name_en) values
  ('pt-BR', 'Português (Brasil)', 'Portuguese (Brazil)'), ('en-US', 'Inglês (EUA)', 'English (US)'),
  ('pt-PT', 'Português (Portugal)', 'Portuguese (Portugal)'), ('es', 'Espanhol', 'Spanish'),
  ('fr', 'Francês', 'French'), ('de', 'Alemão', 'German'), ('it', 'Italiano', 'Italian')
on conflict (code) do nothing;

insert into public.article_categories (slug, name_pt, name_en) values
  ('onde-assistir', 'Onde assistir', 'Where to watch'),
  ('lancamentos', 'Lançamentos', 'New releases'),
  ('recomendacoes', 'Recomendações', 'Recommendations'),
  ('curiosidades', 'Curiosidades', 'Trivia'),
  ('criticas', 'Críticas', 'Reviews'),
  ('noticias', 'Notícias', 'News')
on conflict (slug) do nothing;

insert into public.site_settings (key, value, is_public) values
  ('ads.enabled', 'false'::jsonb, true),
  ('features.recommendations', 'true'::jsonb, true),
  ('features.blog', 'true'::jsonb, true),
  ('brand.name', '"FilmFlix"'::jsonb, true),
  ('brand.contact_email', 'null'::jsonb, true),
  ('brand.company_name', 'null'::jsonb, true),
  ('brand.social', '{}'::jsonb, true),
  ('google.ga_measurement_id', 'null'::jsonb, true),
  ('google.adsense_client_id', 'null'::jsonb, true),
  ('regions.published', '["br","us"]'::jsonb, true)
on conflict (key) do nothing;
