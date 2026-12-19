-- Resolve the public selection against its own workspace and current permission
-- on every request, including existing walls and widgets. Anonymous submissions
-- keep only the story (including any submitted recording), not attribution.
CREATE OR REPLACE FUNCTION public.get_wall_public(p_slug text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  w public.walls;
  result jsonb;
BEGIN
  SELECT * INTO w FROM public.walls WHERE slug = p_slug AND is_published = true;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'id', w.id,
    'name', w.name,
    'slug', w.slug,
    'header_title', w.header_title,
    'header_subtitle', w.header_subtitle,
    'logo_url', w.logo_url,
    'layout', w.layout,
    'columns', w.columns,
    'background_color', w.background_color,
    'accent_color', w.accent_color,
    'testimonials', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', t.id,
        'author_name', public.mask_author_name(t.author_name, t.display_preference),
        'author_title', CASE WHEN t.display_preference = 'anonymous' THEN NULL ELSE t.author_title END,
        'author_company', CASE WHEN t.display_preference = 'anonymous' THEN NULL ELSE t.author_company END,
        'author_avatar', CASE WHEN t.display_preference = 'anonymous' THEN NULL ELSE t.author_avatar END,
        'display_preference', t.display_preference,
        'content', t.content,
        'rating', t.rating,
        'type', t.type,
        'video_url', CASE WHEN t.type = 'video' THEN t.video_url END,
        'audio_url', CASE WHEN t.type = 'audio' THEN t.audio_url END,
        'thumbnail_url', CASE WHEN t.type = 'video' AND t.display_preference <> 'anonymous' THEN t.thumbnail_url END,
        'created_at', t.created_at
      ) ORDER BY array_position(w.testimonial_ids, t.id)), '[]'::jsonb)
      FROM public.testimonials t
      WHERE t.id = ANY(w.testimonial_ids)
        AND t.user_id = w.user_id
        AND t.status = 'approved'
        AND t.consent_given IS TRUE
    )
  ) INTO result;

  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_widget_public(p_widget_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  w public.widgets;
  result jsonb;
BEGIN
  SELECT * INTO w FROM public.widgets WHERE id = p_widget_id AND is_active = true;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'id', w.id,
    'name', w.name,
    'type', w.type,
    'theme', w.theme,
    'auto_rotate', w.auto_rotate,
    'show_rating', w.show_rating,
    'show_date', w.show_date,
    'settings', w.settings,
    'testimonials', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', t.id,
        'author_name', public.mask_author_name(t.author_name, t.display_preference),
        'author_title', CASE WHEN t.display_preference = 'anonymous' THEN NULL ELSE t.author_title END,
        'author_company', CASE WHEN t.display_preference = 'anonymous' THEN NULL ELSE t.author_company END,
        'author_avatar', CASE WHEN t.display_preference = 'anonymous' THEN NULL ELSE t.author_avatar END,
        'display_preference', t.display_preference,
        'content', t.content,
        'rating', t.rating,
        'type', t.type,
        'video_url', CASE WHEN t.type = 'video' THEN t.video_url END,
        'audio_url', CASE WHEN t.type = 'audio' THEN t.audio_url END,
        'thumbnail_url', CASE WHEN t.type = 'video' AND t.display_preference <> 'anonymous' THEN t.thumbnail_url END,
        'created_at', t.created_at
      ) ORDER BY array_position(w.testimonial_ids, t.id)), '[]'::jsonb)
      FROM public.testimonials t
      WHERE t.id = ANY(w.testimonial_ids)
        AND t.user_id = w.user_id
        AND t.status = 'approved'
        AND t.consent_given IS TRUE
    )
  ) INTO result;

  RETURN result;
END;
$function$;
