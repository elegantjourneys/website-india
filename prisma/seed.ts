import { PrismaClient } from "@prisma/client";
import {
  DESTINATIONS_DATA,
  JOURNAL_ARTICLES_DATA,
  PACKAGES_DATA,
  REVIEWS_DATA,
} from "../src/data/catalog";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Elegant Journeys PostgreSQL database...");

  const destinationMap = new Map<string, string>();

  for (const dest of DESTINATIONS_DATA) {
    const record = await prisma.destination.upsert({
      where: { slug: dest.slug },
      update: {
        name: dest.name,
        region: dest.region,
        tagline: dest.tagline,
        description: dest.description,
        heroImage: dest.heroImage,
        bestSeason: dest.bestSeason,
        featured: dest.featured,
        sortOrder: dest.sortOrder,
      },
      create: dest,
    });
    destinationMap.set(dest.slug, record.id);
  }

  const activeSlugs = PACKAGES_DATA.map((p) => p.slug);
  await prisma.package.deleteMany({
    where: { slug: { notIn: activeSlugs } },
  });

  const packageMap = new Map<string, string>();

  for (const pkg of PACKAGES_DATA) {
    const destinationId = destinationMap.get(pkg.destinationSlug);
    if (!destinationId) {
      throw new Error(`Missing destination for slug: ${pkg.destinationSlug}`);
    }

    const payload = {
      title: pkg.title,
      subtitle: pkg.subtitle,
      category: pkg.category,
      planTier: pkg.planTier,
      exCities: pkg.exCities,
      routeLabel: pkg.routeLabel,
      travelWindow: pkg.travelWindow,
      flightInfo: pkg.flightInfo,
      moreCitiesCount: pkg.moreCitiesCount,
      hotelTier: pkg.hotelTier,
      mealPlan: pkg.mealPlan ?? null,
      sightseeingTag: pkg.sightseeingTag ?? null,
      seatsLeft: pkg.seatsLeft,
      seatsTotal: pkg.seatsTotal,
      seatDates: pkg.seatDates ?? null,
      badges: pkg.badges,
      hasMultiplePlans: pkg.hasMultiplePlans,
      emiAvailable: pkg.emiAvailable,
      durationDays: pkg.durationDays,
      pricePerGuest: pkg.pricePerGuest,
      groupType: pkg.groupType,
      rating: pkg.rating,
      reviewCount: pkg.reviewCount,
      featured: pkg.featured,
      heroImage: pkg.heroImage,
      galleryImages: pkg.galleryImages,
      highlights: pkg.highlights,
      inclusions: pkg.inclusions,
      itinerary: pkg.itinerary as unknown as object[],
      overview: pkg.overview,
      destinationId,
    };

    const record = await prisma.package.upsert({
      where: { slug: pkg.slug },
      update: payload,
      create: {
        slug: pkg.slug,
        ...payload,
      },
    });
    packageMap.set(pkg.slug, record.id);
  }

  await prisma.review.deleteMany({});
  for (const review of REVIEWS_DATA) {
    await prisma.review.create({
      data: {
        guestName: review.guestName,
        guestLocation: review.guestLocation,
        rating: review.rating,
        title: review.title,
        quote: review.quote,
        travelMonth: review.travelMonth,
        verified: review.verified,
        featured: review.featured,
        packageId: review.packageSlug
          ? packageMap.get(review.packageSlug) ?? null
          : null,
      },
    });
  }

  for (const article of JOURNAL_ARTICLES_DATA) {
    await prisma.journalArticle.upsert({
      where: { slug: article.slug },
      update: article,
      create: article,
    });
  }

  console.log(
    `Seeded ${DESTINATIONS_DATA.length} destinations, ${PACKAGES_DATA.length} packages, ${REVIEWS_DATA.length} reviews, and ${JOURNAL_ARTICLES_DATA.length} journal articles.`
  );
}

main()
  .catch((err) => {
    console.error("Failed to seed database:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
