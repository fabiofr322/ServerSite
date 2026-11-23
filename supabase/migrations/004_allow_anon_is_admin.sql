-- RLS policies call is_admin() for every role; for anon it simply returns false.
grant execute on function public.is_admin() to anon;
