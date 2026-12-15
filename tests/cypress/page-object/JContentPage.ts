import { BasePage } from '@jahia/cypress'

/** The frame of the Page Builder, which renders the page in edit mode. */
const PAGE_BUILDER_FRAME = 'iframe[data-sel-role="page-builder-frame-active"]'

/** The pages of a site in jContent, with the Page Builder of the selected page. */
export class JContentPage extends BasePage {
    /** Opens a page of the site, by its path under the site, such as `home/my-page`. */
    static visit(siteKey: string, pagePath: string) {
        cy.visit(`/jahia/jcontent/${siteKey}/en/pages/${pagePath}`)
        return new JContentPage()
    }

    /** The body of the page that the Page Builder renders, as a retryable query chain. */
    frameBody() {
        return cy.get(PAGE_BUILDER_FRAME, { timeout: 30000 }).its('0.contentDocument.body')
    }

    /** An item of the pages tree, by the system name of its page. */
    pagesTreeItem(pageName: string) {
        return cy.get(`section:has(header[aria-controls="pages"]) [role="treeitem"][data-sel-role="${pageName}"]`)
    }
}
