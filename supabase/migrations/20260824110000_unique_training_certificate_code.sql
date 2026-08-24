-- Garante que cada certificado emitido tenha um código de autenticidade exclusivo.
CREATE UNIQUE INDEX IF NOT EXISTS rh_training_enrollments_certificate_code_unique
  ON public.rh_training_enrollments (certificate_code)
  WHERE certificate_code IS NOT NULL;
