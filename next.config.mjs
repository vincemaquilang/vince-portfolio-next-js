/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export -> generates ./out folder that Firebase Hosting serves
  output: 'export',
  images: { unoptimized: true },
  // Hide the Next.js "N" dev tools button (local dev only)
  devIndicators: false,
};

export default nextConfig;
