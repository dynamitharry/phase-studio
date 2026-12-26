// Answers the question that Phase has open, with a name where one is asked for.
export async function agree(page, name) {
  const ask = page.locator("dialog[open]");
  await ask.waitFor();
  if (name !== undefined) await ask.locator("input").fill(name);
  await ask.locator(".yes").click();
  await ask.waitFor({ state: "detached" });
}
