import type { Metadata } from 'next';
import Script from 'next/script';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://revathi.tech'),
  title: {
    default: 'Revathi K. | Technical Lead & Full-Stack Architect',
    template: '%s | Revathi K.',
  },
  description:
    'Revathi K. is a Technical Lead & Full-Stack Architect with 10+ years delivering enterprise ERP & web apps in PHP, Laravel, Next.js, React & Node.js.',
  applicationName: 'Revathi K',
  authors: [{ name: 'Revathi K.', url: 'https://revathi.tech' }],
  generator: 'Next.js',
  keywords: [
    'Revathi K',
    'revathi.tech',
    'Technical Lead',
    'Full-Stack Architect',
    'Senior Web Developer',
    'PHP Laravel Expert',
    'CodeIgniter',
    'Yii2 Framework',
    'Next.js Developer',
    'React.js Developer',
    'Node.js Architect',
    'NestJS',
    'Enterprise ERP Architect',
    'MySQL',
    'PostgreSQL',
    'Web Application Architecture',
    'Software Engineering Leadership',
    'Chennai Tech Lead',
    'LiteSpark',
  ],
  referrer: 'origin-when-cross-origin',
  creator: 'Revathi K.',
  publisher: 'Revathi K.',
  alternates: {
    canonical: 'https://revathi.tech',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/icon.svg' }],
  },
  openGraph: {
    type: 'profile',
    firstName: 'Revathi',
    lastName: 'K',
    username: 'revathi-rise',
    gender: 'female',
    locale: 'en_US',
    url: 'https://revathi.tech',
    siteName: 'Revathi K',
    title: 'Revathi K. | Technical Lead & Full-Stack Architect',
    description:
      'Revathi K. is a Technical Lead & Full-Stack Architect with 10+ years delivering enterprise ERP & web apps in PHP, Laravel, Next.js, React & Node.js.',
    images: [
      {
        url: 'https://revathi.tech/profile.jpg',
        width: 400,
        height: 400,
        alt: 'Revathi K. - Technical Lead & Full-Stack Architect',
        type: 'image/jpeg',
      },
    ],
  },
  twitter: {
    card: 'summary',
    title: 'Revathi K. | Technical Lead & Full-Stack Architect',
    description:
      '10+ years driving web application development, developer mentorship, QA coordination, and client delivery.',
    images: ['https://revathi.tech/profile.jpg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  other: {
    thumbnail: 'https://revathi.tech/profile.jpg',
  },
  category: 'technology',
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Person',
      '@id': 'https://revathi.tech/#person',
      name: 'Revathi K.',
      alternateName: ['Revathi K', 'Revathi', 'Revathi K Technical Lead'],
      jobTitle: 'Technical Lead & Full-Stack Architect',
      description:
        'Revathi K. is a Senior Technical Lead & Full-Stack Architect with 10+ years of proven delivery across web application engineering, developer & QA leadership, and scalable platforms in ERP, recruitment, video streaming, and mobility.',
      url: 'https://revathi.tech',
      image: [
        'https://revathi.tech/profile.jpg',
        'https://revathi.tech/profile-cutout.png',
      ],
      thumbnailUrl: 'https://revathi.tech/profile.jpg',
      email: 'mailto:revathimss7@gmail.com',
      telephone: '+919994157428',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Chennai',
        addressRegion: 'Tamil Nadu',
        addressCountry: 'India',
      },
      sameAs: [
        'https://www.linkedin.com/in/revathi-k-175226b3/',
        'https://github.com/revathi-rise',
        'https://www.youtube.com/@litespark-r2r/shorts',
        'https://litetaxi.online',
      ],
      knowsAbout: [
        'Full-Stack Web Architecture',
        'Software Engineering Leadership',
        'Agile Methodologies & Sprint Delivery',
        'LLM Integration & Conversational AI (Groq, Whisper, Neural TTS)',
        'TypeScript, React.js, Next.js & Flutter',
        'PHP Frameworks (Laravel, Yii, Yii2, CodeIgniter)',
        'Node.js, NestJS & RESTful Microservices',
        'Enterprise ERP Systems',
        'Relational Database Design (MySQL, PostgreSQL)',
        'Payment Gateway Integration (Razorpay, Stripe, UPI QR)',
        'Docker, Caddy Auto-TLS & GitHub Actions CI/CD',
      ],
      hasCredential: [
        {
          '@type': 'EducationalOccupationalCredential',
          name: 'Agile Certification',
          credentialCategory: 'certificate',
          recognizedBy: {
            '@type': 'Organization',
            name: 'Great Learning',
          },
          url: 'https://www.mygreatlearning.com/certificate/UDHZHBRH',
        },
      ],
    },
    {
      '@type': 'WebSite',
      '@id': 'https://revathi.tech/#website',
      url: 'https://revathi.tech/',
      name: 'Revathi K',
      alternateName: ['Revathi K.', 'Revathi K Portfolio', 'revathi.tech'],
      description:
        'Official portfolio and technical projects of Revathi K., Technical Lead & Full-Stack Architect.',
      publisher: {
        '@id': 'https://revathi.tech/#person',
      },
      inLanguage: 'en-US',
    },
    {
      '@type': 'ProfilePage',
      '@id': 'https://revathi.tech/#webpage',
      url: 'https://revathi.tech',
      name: 'Revathi K. — Technical Lead & Full-Stack Architect',
      image: 'https://revathi.tech/profile.jpg',
      thumbnailUrl: 'https://revathi.tech/profile.jpg',
      isPartOf: {
        '@id': 'https://revathi.tech/#website',
      },
      about: {
        '@id': 'https://revathi.tech/#person',
      },
      mainEntity: {
        '@id': 'https://revathi.tech/#person',
      },
      primaryImageOfPage: {
        '@type': 'ImageObject',
        '@id': 'https://revathi.tech/#profileImage',
        url: 'https://revathi.tech/profile.jpg',
        contentUrl: 'https://revathi.tech/profile.jpg',
        caption: 'Revathi K. - Technical Lead & Full-Stack Architect',
        width: 400,
        height: 400,
      },
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark scroll-smooth">
      <body className="font-sans bg-[#07090e] text-slate-100 antialiased selection:bg-purple-500/30 selection:text-white">
        {/* Google Tag Manager / Analytics Tracking */}
        <Script
          strategy="afterInteractive"
          src="https://www.googletagmanager.com/gtm.js?id=GTM-TFK7PXZ4"
        />
        <Script id="gtm-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
          `}
        </Script>

        {/* Structured Data JSON-LD Schema */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
