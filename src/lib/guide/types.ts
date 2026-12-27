export type GuideTextSegment = {
  type: "text";
  text: string;
};

export type GuideRubySegment = {
  type: "ruby";
  text: string;
  reading: string;
};

export type GuideSegment = GuideTextSegment | GuideRubySegment;

export type GuideInline =
  | GuideSegment
  | { type: "strong"; children: GuideInline[] }
  | { type: "emphasis"; children: GuideInline[] }
  | { type: "link"; url: string; children: GuideInline[] }
  | { type: "break" };

export type GuideBlock =
  | { type: "heading"; depth: 2 | 3; anchor: string; children: GuideInline[] }
  | { type: "paragraph"; children: GuideInline[] }
  | { type: "list"; ordered: boolean; items: GuideInline[][] }
  | { type: "image"; url: string; alt: string }
  | { type: "code"; lang?: string; value: string };

export type GuideSection = {
  anchor: string;
  title: GuideInline[];
  children: GuideBlock[];
};

export type GuideTocEntry = {
  anchor: string;
  label: string;
};

export type GuideDocument = {
  title: GuideInline[];
  description: GuideInline[];
  toc: GuideTocEntry[];
  sections: GuideSection[];
};
