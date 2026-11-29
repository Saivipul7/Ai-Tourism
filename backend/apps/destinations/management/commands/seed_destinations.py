"""Idempotent management command to seed curated demo destinations."""

from django.core.management.base import BaseCommand

from apps.destinations.models import Destination

DEMO_DESTINATIONS = [
    {
        "name": "Goa",
        "country": "India",
        "region": "Konkan Coast",
        "description": "Sun-drenched beaches, Portuguese-era churches, coastal spice farms, and relaxed seaside shacks.",
        "image_url": "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1200&q=80",
        "estimated_budget": 3200,
        "best_season": "November to February",
        "category": "beach",
        "latitude": 15.2993,
        "longitude": 74.1240,
    },
    {
        "name": "Jaipur",
        "country": "India",
        "region": "Rajasthan",
        "description": "The Pink City featuring Amber Fort, Hawa Mahal, bustling bazaars, and royal Rajasthani cuisine.",
        "image_url": "https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1200&q=80",
        "estimated_budget": 2800,
        "best_season": "October to March",
        "category": "history",
        "latitude": 26.9124,
        "longitude": 75.7873,
    },
    {
        "name": "Manali",
        "country": "India",
        "region": "Himachal Pradesh",
        "description": "Alpine valleys, pine forests, Solang adventure sports, and cozy mountain cafes along the Beas River.",
        "image_url": "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=80",
        "estimated_budget": 2600,
        "best_season": "March to June, October to February",
        "category": "adventure",
        "latitude": 32.2396,
        "longitude": 77.1887,
    },
    {
        "name": "Kerala Backwaters",
        "country": "India",
        "region": "Kerala",
        "description": "Serene palm-lined canals in Alleppey and Kumarakom, houseboat cruises, and spice-infused coastal meals.",
        "image_url": "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1200&q=80",
        "estimated_budget": 3500,
        "best_season": "September to March",
        "category": "relaxation",
        "latitude": 9.4981,
        "longitude": 76.3388,
    },
    {
        "name": "Rishikesh",
        "country": "India",
        "region": "Uttarakhand",
        "description": "Yoga capital on the Ganges offering white-water rafting, suspension bridges, and evening Ganga Aarti.",
        "image_url": "https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=1200&q=80",
        "estimated_budget": 2100,
        "best_season": "September to November, February to May",
        "category": "adventure",
        "latitude": 30.0869,
        "longitude": 78.2676,
    },
    {
        "name": "Varanasi",
        "country": "India",
        "region": "Uttar Pradesh",
        "description": "Ancient riverfront ghats, spiritual dawn boat rides, silk weaving alleys, and iconic street food.",
        "image_url": "https://images.unsplash.com/photo-1561361513-2d000a50f0dc?auto=format&fit=crop&w=1200&q=80",
        "estimated_budget": 2000,
        "best_season": "October to March",
        "category": "culture",
        "latitude": 25.3176,
        "longitude": 82.9739,
    },
    {
        "name": "Ladakh",
        "country": "India",
        "region": "Ladakh",
        "description": "High-altitude desert plateaus, Pangong Lake, hilltop monasteries, and dramatic Himalayan passes.",
        "image_url": "https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1200&q=80",
        "estimated_budget": 4000,
        "best_season": "May to September",
        "category": "nature",
        "latitude": 34.1526,
        "longitude": 77.5771,
    },
    {
        "name": "Udaipur",
        "country": "India",
        "region": "Rajasthan",
        "description": "City of Lakes with marble palaces, sunset boat rides on Lake Pichola, and heritage havelis.",
        "image_url": "https://images.unsplash.com/photo-1595658658481-d53d3f999875?auto=format&fit=crop&w=1200&q=80",
        "estimated_budget": 3300,
        "best_season": "October to March",
        "category": "history",
        "latitude": 24.5854,
        "longitude": 73.7125,
    },
    {
        "name": "Andaman Islands",
        "country": "India",
        "region": "Andaman & Nicobar",
        "description": "Turquoise lagoons, coral reefs for snorkeling, Radhanagar Beach, and tropical island calm.",
        "image_url": "https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=1200&q=80",
        "estimated_budget": 4500,
        "best_season": "November to April",
        "category": "beach",
        "latitude": 11.7401,
        "longitude": 92.6586,
    },
    {
        "name": "Bali",
        "country": "Indonesia",
        "region": "Lesser Sunda Islands",
        "description": "Emerald rice terraces in Ubud, clifftop temples, surf beaches, and wellness retreats.",
        "image_url": "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80",
        "estimated_budget": 5500,
        "best_season": "April to October",
        "category": "nature",
        "latitude": -8.4095,
        "longitude": 115.1889,
    },
    {
        "name": "Bangkok",
        "country": "Thailand",
        "region": "Central Thailand",
        "description": "Ornate riverside temples, vibrant night markets, floating markets, and world-famous street food.",
        "image_url": "https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=1200&q=80",
        "estimated_budget": 4800,
        "best_season": "November to February",
        "category": "food",
        "latitude": 13.7563,
        "longitude": 100.5018,
    },
    {
        "name": "Dubai",
        "country": "UAE",
        "region": "Middle East",
        "description": "Futuristic skyline, desert dune safaris, traditional souks, and coastal promenades.",
        "image_url": "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=80",
        "estimated_budget": 9500,
        "best_season": "November to March",
        "category": "city",
        "latitude": 25.2048,
        "longitude": 55.2708,
    },
    {
        "name": "Paris",
        "country": "France",
        "region": "Ile-de-France",
        "description": "Art museums, Seine riverbanks, historic neighborhoods, and iconic patisseries and bistros.",
        "image_url": "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=80",
        "estimated_budget": 12000,
        "best_season": "April to June, September to October",
        "category": "culture",
        "latitude": 48.8566,
        "longitude": 2.3522,
    },
    {
        "name": "Singapore",
        "country": "Singapore",
        "region": "Southeast Asia",
        "description": "Lush urban gardens, multicultural hawker centers, waterfront architecture, and seamless transit.",
        "image_url": "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=1200&q=80",
        "estimated_budget": 9000,
        "best_season": "February to April, July to September",
        "category": "city",
        "latitude": 1.3521,
        "longitude": 103.8198,
    },
]


class Command(BaseCommand):
    help = "Seed curated demo destinations idempotently."

    def handle(self, *args, **options):
        created_count = 0
        updated_count = 0
        for item in DEMO_DESTINATIONS:
            _, created = Destination.objects.update_or_create(
                name=item["name"],
                defaults={**item, "is_demo_data": True},
            )
            if created:
                created_count += 1
            else:
                updated_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {len(DEMO_DESTINATIONS)} demo destinations "
                f"({created_count} created, {updated_count} updated)."
            )
        )
