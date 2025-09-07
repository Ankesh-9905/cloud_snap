/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      // Virtual-hosted–style: <bucket>.s3.<region>.amazonaws.com
      {
        protocol: "https",
        hostname: `${process.env.S3_BUCKET_NAME || ""}.s3.${process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1"}.amazonaws.com`,
        pathname: "/**",
      },
      // Path-style: s3.<region>.amazonaws.com/<bucket>/...
      {
        protocol: "https",
        hostname: `s3.${process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1"}.amazonaws.com`,
        pathname: `/${process.env.S3_BUCKET_NAME || ""}/**`,
      },
      // Generic fallbacks for some S3 endpoints
      { protocol: "https", hostname: "s3.amazonaws.com", pathname: "/**" },
      { protocol: "https", hostname: "*.s3.amazonaws.com", pathname: "/**" },
      { protocol: "https", hostname: "*.s3.*.amazonaws.com", pathname: "/**" },
    ],
    unoptimized: true,
  },
}

export default nextConfig
