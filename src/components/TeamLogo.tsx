"use client";

import { getImageProps } from "next/image";
import { useState } from "react";
import { getDarkLogoUrl } from "@/lib/teamLogo";

interface TeamLogoProps {
  logo?: string;
  className?: string;
}

const SIZE = 24;

// A team's logo, in ESPN's dark background version when the device is in dark
// mode. The browser picks between the two before it loads either, so the wrong
// one never shows first.
const TeamLogo: React.FC<TeamLogoProps> = ({ logo, className = "" }) => {
  const [failedDarkLogo, setFailedDarkLogo] = useState<string | null>(null);

  if (!logo) {
    return null;
  }

  const darkLogo = getDarkLogoUrl(logo);
  const { props } = getImageProps({
    src: logo,
    alt: "",
    width: SIZE,
    height: SIZE,
    // Keeps every logo in the same box, whatever shape ESPN's file is. Without
    // max-w-none the standings table leaves no room for the logo, and the tag
    // beside the team slides over the next column.
    className: "size-6 max-w-none object-contain",
  });

  return (
    // The picture is the one item the parent lays out. With "contents" the
    // source would count as an item too and push the logo out of its column.
    <picture className={`block size-6 shrink-0 ${className}`}>
      {darkLogo && darkLogo !== failedDarkLogo && (
        <source
          media="(prefers-color-scheme: dark)"
          srcSet={
            getImageProps({
              src: darkLogo,
              alt: "",
              width: SIZE,
              height: SIZE,
            }).props.srcSet
          }
        />
      )}
      {/* Without its dark source, the picture falls back to the normal logo. */}
      <img {...props} alt="" onError={() => setFailedDarkLogo(darkLogo)} />
    </picture>
  );
};

export default TeamLogo;
