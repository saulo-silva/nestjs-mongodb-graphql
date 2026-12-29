export const isProduction = () => process.env.NODE_ENV === 'production';

// Número de saltos ou lista de IPs/sub-redes, no formato do "trust proxy" do Express.
export const trustProxy = (): number | string | false => {
  const value = process.env.TRUST_PROXY?.trim();
  if (!value) return false;
  return /^\d+$/.test(value) ? Number(value) : value;
};
