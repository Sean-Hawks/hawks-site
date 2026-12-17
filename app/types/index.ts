export type RoleTag = {
  label: string;
  color: string;
};

export type PostSeriesMembership = {
  slug: string;
  order: number;
  title?: string;
};

export interface Post {
  date: string;
  title: string;
  desc: string;
  slug: string;
  sourceFile?: string;
  status?: string;
  tags: string[];
  series?: PostSeriesMembership;
  relatedTalks?: string[];
  ogImage?: string;
  content?: string; // 文章完整內容（HTML 或 Markdown）
  banner?: string; // 新增：文章封面圖片路徑 (例如: "/images/banner.jpg")
  bannerPosition?: string;
  bannerCaption?: { edition: string; title: string; subtitle: string };
}

export interface Talk {
  id: string;      // 檔名 (slug)
  title: string;
  date: string;
  year: string;    // 從 date 自動產生
  event?: string;  // 改為選填
  status?: string;
  desc: string;    // 對應 Markdown 的內文
  subtitle?: string;
  tags?: string[];
  slides?: string;
  video?: string;
  banner?: string; // 新增：Talk 封面圖片路徑
  relatedPosts?: string[];
  ogImage?: string;
  titleGenerated?: boolean;
}
