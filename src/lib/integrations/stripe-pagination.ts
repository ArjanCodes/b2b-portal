export const STRIPE_PAGE_SIZE = 100;
export const STRIPE_LIST_CAP = 500;

type Page<Item> = { data: Item[]; has_more: boolean };

export const collectPages = async <Item extends { id: string }>(
  fetchPage: (startingAfter: string | undefined) => Promise<Page<Item>>,
  cap = STRIPE_LIST_CAP,
) => {
  const items: Item[] = [];
  let startingAfter: string | undefined;

  while (items.length < cap) {
    const page = await fetchPage(startingAfter);
    items.push(...page.data);

    const last = page.data.at(-1);
    if (!page.has_more || !last) {
      break;
    }
    startingAfter = last.id;
  }

  return items.slice(0, cap);
};
