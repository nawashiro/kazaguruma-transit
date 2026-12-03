import {
  SITE_AUDIENCE_TYPE,
  SITE_DESCRIPTION,
} from "@/lib/site/site-description";

export function buildStructuredData() {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "風ぐるま乗換案内【非公式】",
    description: SITE_DESCRIPTION,
    applicationCategory: "TravelApplication",
    operatingSystem: "All",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "JPY",
    },
    audience: {
      "@type": "PeopleAudience",
      audienceType: SITE_AUDIENCE_TYPE,
    },
    author: {
      "@type": "Person",
      name: "Nawashiro",
    },
    provider: {
      "@type": "Person",
      name: "Nawashiro",
    },
    about: {
      "@type": "BusService",
      name: "風ぐるま",
      description: "千代田区の地域福祉交通バスサービス",
      areaServed: {
        "@type": "City",
        name: "千代田区",
        containedIn: {
          "@type": "State",
          name: "東京都",
        },
      },
    },
  };
}

export default function StructuredData() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(buildStructuredData()) }}
    />
  );
}
