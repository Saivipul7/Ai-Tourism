import MapView from "./MapView";

export default function DestinationMap({ latitude, longitude, name, region, country, markers = [] }) {
  const subtitle = [region, country].filter(Boolean).join(", ");
  return (
    <MapView
      latitude={latitude}
      longitude={longitude}
      name={name}
      subtitle={subtitle}
      markers={markers}
      zoom={11}
      heightClass="h-80"
    />
  );
}
