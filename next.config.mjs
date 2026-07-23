/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export -> generates ./out folder that Firebase Hosting serves
  output: 'export',
  images: { unoptimized: true },
};

export default nextConfig;
