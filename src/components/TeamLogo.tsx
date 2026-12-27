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
const TeamLogo: React.FC<TeamLogoProps> = ({ logo, className }) => {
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
    className,
  });

  return (
    // "contents" lets the img take part in the parent's layout directly.
    <picture className="contents">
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
