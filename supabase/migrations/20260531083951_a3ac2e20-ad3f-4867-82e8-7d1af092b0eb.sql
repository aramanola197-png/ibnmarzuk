CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- MEMORIES
CREATE TABLE public.memories (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  kind text NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  tags text[] DEFAULT '{}',
  source_project_id uuid,
  pinned boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE INDEX idx_memories_user ON public.memories(user_id, created_at DESC);
CREATE INDEX idx_memories_user_kind ON public.memories(user_id, kind);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.memories TO authenticated;
GRANT ALL ON public.memories TO service_role;

ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own memories select" ON public.memories FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own memories insert" ON public.memories FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own memories update" ON public.memories FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own memories delete" ON public.memories FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TRIGGER update_memories_updated_at
BEFORE UPDATE ON public.memories
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- OPPORTUNITIES
CREATE TABLE public.opportunities (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  source text NOT NULL,
  external_id text NOT NULL,
  kind text NOT NULL DEFAULT 'bounty',
  title text NOT NULL,
  url text NOT NULL,
  description text,
  reward_usd numeric,
  deadline timestamp with time zone,
  difficulty text,
  raw jsonb,
  score integer,
  score_reason text,
  status text NOT NULL DEFAULT 'new',
  project_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id, source, external_id)
);
CREATE INDEX idx_opportunities_user ON public.opportunities(user_id, score DESC NULLS LAST, deadline);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.opportunities TO authenticated;
GRANT ALL ON public.opportunities TO service_role;

ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own opps select" ON public.opportunities FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own opps insert" ON public.opportunities FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own opps update" ON public.opportunities FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own opps delete" ON public.opportunities FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TRIGGER update_opportunities_updated_at
BEFORE UPDATE ON public.opportunities
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();