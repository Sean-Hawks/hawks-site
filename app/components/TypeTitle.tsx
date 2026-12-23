import { PageTitle } from "../impressions/InkTitle";

export default function TypeTitle({ name, text }: { name: string; text: string }) {
  return (
    <>
      <span className="edition-name" lang="en">
        <PageTitle>{name}</PageTitle>
      </span>
      <span className="edition-label">{text}</span>
    </>
  );
}
