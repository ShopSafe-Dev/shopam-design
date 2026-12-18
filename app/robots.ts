import { SITE } from '@/lib/site'
import { MetadataRoute } from 'next'
 
export default function robots(): MetadataRoute.Robots {
  const baseUrl = SITE.url // lib/legal/types.ts
  
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/dashboard/',
          '/api/',
          '/auth/user-verify',
          '/email/',
          '/_next/',
        ],
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: ['/dashboard/', '/api/', '/email/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}