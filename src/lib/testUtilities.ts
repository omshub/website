import postcss from 'postcss';

declare function compileUtilities(): Promise<string>;

async function utilityRules() {
  const css = postcss.parse(await compileUtilities());
  css.walkAtRules('layer', (rule) => {
    if (
      rule.nodes &&
      (rule.params === 'utilities' || rule.params === 'theme')
    ) {
      rule.replaceWith(...rule.nodes);
    } else {
      rule.remove();
    }
  });
  return css;
}

const utilities = utilityRules();
const sheet = document.createElement('style');

// jsdom has no viewport or print mode. Choose the media for the current case.
export async function loadUtilities(matches?: (query: string) => boolean) {
  const css = (await utilities).clone();
  if (matches) {
    css.walkAtRules('media', (rule) => {
      if (rule.nodes && matches(rule.params)) rule.replaceWith(...rule.nodes);
      else rule.remove();
    });
  }
  sheet.textContent = css.toString();
  // Media-specific cases replace the page between renders.
  (matches ? document.body : document.head).append(sheet);
  return sheet.textContent;
}
