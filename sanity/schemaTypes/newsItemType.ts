import { defineField, defineType } from "sanity"
import { apiVersion } from "../env"

// Every date and time in the Studio is shown and entered in Harare time, whatever the editor's
// computer is set to, so a story scheduled for 06:00 goes out at 06:00 CAT.
const HARARE_TIME = { displayTimeZone: "Africa/Harare", allowTimeZoneSwitch: false, timeStep: 5 }

export default defineType({
    name: "newsItem",
    title: "News",
    type: "document",
    fields: [
        defineField({
            name: "title",
            title: "Headline",
            type: "string",
            validation: (Rule) => [
                Rule.required().error("Add a headline"),
                Rule.max(140).error("Headlines are under 140 characters. Has the story text gone in here by mistake?"),
            ],
        }),
        defineField({
            name: "slug",
            title: "Slug",
            type: "slug",
            description:
                "The story's web address. Locked once the story is live: changing it would break every link to the story and lose its search ranking.",
            options: {
                source: "title",
                maxLength: 96,
            },
            // Not required: Publish fills it in from the title when empty (sanity/actions/setPublishedAt.ts).
            // Read-only once the story is live; a scheduled story can still change it.
            readOnly: ({ document }) => {
                const doc = document as { slug?: { current?: string }; publishedAt?: string } | undefined
                return Boolean(doc?.slug?.current && doc.publishedAt && new Date(doc.publishedAt) <= new Date())
            },
        }),
        defineField({
            name: "publishedAt",
            title: "Published at",
            type: "datetime",
            description:
                "Harare time. Leave empty to publish now. To schedule, set a future time and click Publish: the story stays off the website until then and appears within a couple of minutes of that time. Never change it to move a story up the homepage (use Homepage placement).",
            options: HARARE_TIME,
        }),
        defineField({
            name: "lastUpdated",
            title: "Last substantial update",
            type: "datetime",
            options: HARARE_TIME,
            description:
                "Set this when the story gains important new information. Readers see “Updated …” and Google sees the change. Leave it alone for typo fixes.",
            validation: (Rule) =>
                Rule.custom((value: string | undefined, context: any) =>
                    value && context.document?.publishedAt && value < context.document.publishedAt
                        ? "The update can't be before the story was published"
                        : true,
                ),
        }),
        defineField({
            name: "author",
            title: "Author",
            type: "reference",
            to: { type: "author" },
            validation: (Rule) => Rule.required().error("Add a byline before publishing"),
        }),
        defineField({
            name: "mainImage",
            title: "Main image",
            type: "image",
            options: {
                hotspot: true,
            },
            // A warning, not an error: editors can still publish. Google Discover and Top Stories
            // prefer images at least 1200px wide, and smaller ones can keep a story out of Discover.
            // The asset id carries the size, e.g. "image-<hash>-515x596-jpg".
            validation: (Rule) =>
                Rule.custom((image: { asset?: { _ref?: string } } | undefined) => {
                    const width = Number(image?.asset?._ref?.match(/-(\d+)x\d+-[a-z]+$/)?.[1])
                    return width && width < 1200
                        ? `This photo is ${width}px wide. Use one at least 1200px wide so the story can appear with a large image in Google Discover and Top Stories.`
                        : true
                }).warning(),
            fields: [
                {
                    name: "alt",
                    type: "string",
                    title: "Photo description",
                    description: "Describe the photo for readers who can't see it. Also helps Google Images.",
                    validation: (Rule) =>
                        Rule.custom((alt: string | undefined, context: any) =>
                            context.parent?.asset && !alt?.trim() ? "Describe the photo before publishing" : true,
                        ),
                },
                {
                    name: "caption",
                    type: "string",
                    title: "Caption and credit",
                    description: "Shown under the photo on the story page, e.g. “Photo: supplied”",
                },
            ],
        }),
        defineField({
            name: "excerpt",
            title: "Summary",
            type: "text",
            rows: 3,
            // Same limit as the writer portal (components/write/story-form.tsx)
            description:
                "One or two sentences under the headline. Story cards show about the first 180 characters, so put the key point first. Up to 600 characters.",
            validation: (Rule) => [
                Rule.required().error("Add a summary before publishing"),
                Rule.max(600).error("Keep the summary under 600 characters"),
            ],
        }),
        defineField({
            name: "seoTitle",
            title: "Search headline (optional)",
            type: "string",
            fieldset: "search",
            description:
                "What Google and Bing show as the title. Use it when people search with words the headline leaves out, such as a full name: “Prophet Uebert Angel arrested…”. Leave empty to use the headline.",
            validation: (Rule) => [
                Rule.max(70).warning("Search engines cut titles at about 60 characters"),
                // A warning, not an error: editors can still publish. People search with full names
                // ("uebert angel arrested"), so a headline such as "Prophet Angel arrested" stays on page 2.
                // Warn when the headline (or this field) uses only part of a tag's name, such as "Angel"
                // for the tag "Uebert Angel". A tag the headline doesn't mention at all, such as a
                // country, is fine: the warning is about half-names, not about every tag.
                Rule.custom(async (seoTitle: string | undefined, context: any) => {
                    const refs: string[] = (context.document?.tags ?? []).map((t: { _ref?: string }) => t._ref).filter(Boolean)
                    if (!refs.length) return true
                    const ids = refs.flatMap((id) => [id, `drafts.${id}`])
                    const names: string[] = await context
                        .getClient({ apiVersion })
                        .fetch(`*[_type == "tag" && _id in $ids].title`, { ids })
                    const words = (s: string | undefined) => ` ${(s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `
                    // A word counts with any ending, so "South African" names the tag "South Africa"
                    const used = (words(context.document?.title) + words(seoTitle)).split(" ").filter(Boolean)
                    const has = (w: string) => used.some((u) => u.startsWith(w))
                    const halfNamed = [...new Set((names ?? []).filter(Boolean))].filter((name) => {
                        const parts = words(name).trim().split(" ").filter((w) => w.length > 2)
                        return parts.length > 1 && parts.some(has) && !parts.every(has)
                    })
                    return halfNamed.length
                        ? `The headline uses only part of ${halfNamed.map((n) => `“${n}”`).join(", ")}. People search with full names, so write a Search headline with the full name, e.g. “Uebert Angel arrested on indecent assault charges”.`
                        : true
                }).warning(),
            ],
        }),
        defineField({
            name: "seoDescription",
            title: "Search description (optional)",
            type: "text",
            rows: 2,
            fieldset: "search",
            description:
                "The line under the title in search results: who, what, where, in plain words. Leave empty to use the summary.",
            validation: (Rule) => Rule.max(160).warning("Search engines show about 160 characters"),
        }),
        defineField({
            name: "categories",
            title: "Sections",
            type: "array",
            description: "The first section is the main one: it is shown on the story and decides where it appears",
            of: [{ type: "reference", to: { type: "category" } }],
            validation: (Rule) => Rule.required().min(1).error("Choose at least one section before publishing"),
        }),
        defineField({
            name: "region",
            title: "Region",
            type: "string",
            description: "Where the story is from. Decides the Zimbabwe, Africa and World pages it appears on.",
            options: {
                list: [
                    { title: "Zimbabwe", value: "zimbabwe" },
                    { title: "Africa", value: "africa" },
                    { title: "World", value: "world" },
                ],
                layout: "radio",
                direction: "horizontal",
            },
            validation: (Rule) => Rule.required().error("Choose a region before publishing"),
        }),
        defineField({
            // Same list as STORY_TYPES in lib/site/config.ts and the writer portal
            name: "storyType",
            title: "Story type",
            type: "string",
            description: "Shown as a label on the story, so readers can tell reporting from analysis and opinion",
            initialValue: "news",
            validation: (Rule) => Rule.required().error("Choose a story type"),
            options: {
                list: [
                    { title: "News", value: "news" },
                    { title: "Live updates", value: "live" },
                    { title: "Analysis", value: "analysis" },
                    { title: "Opinion", value: "opinion" },
                    { title: "Investigation", value: "investigation" },
                    { title: "Interview", value: "interview" },
                    { title: "Explainer", value: "explainer" },
                    { title: "Feature", value: "feature" },
                ],
            },
        }),
        defineField({
            name: "placement",
            title: "Homepage placement",
            type: "string",
            fieldset: "homepage",
            description:
                "Lead story: the large story at the top of the homepage (the newest active lead is used). Top story: pinned beside it. Normal: only in Latest news.",
            options: {
                list: [
                    { title: "Normal", value: "normal" },
                    { title: "Lead story", value: "lead" },
                    { title: "Top story", value: "top" },
                ],
                layout: "radio",
                direction: "horizontal",
            },
            initialValue: "normal",
        }),
        defineField({
            name: "topOrder",
            title: "Top story order",
            type: "number",
            fieldset: "homepage",
            description: "1 shows first. Leave empty to order top stories by publish time.",
            hidden: ({ document }: any) => document?.placement !== "top",
            validation: (Rule) => Rule.integer().min(1).max(10),
        }),
        defineField({
            name: "featuredUntil",
            title: "Featured until",
            type: "datetime",
            options: HARARE_TIME,
            fieldset: "homepage",
            description: "When the story leaves its lead or top position. Leave empty to keep it there until you change it.",
            hidden: ({ document }: any) => !document?.placement || document.placement === "normal",
        }),
        defineField({
            name: "breaking",
            title: "Breaking news",
            type: "boolean",
            fieldset: "homepage",
            description: "Shows a red BREAKING label on the story and puts it in the breaking band at the top of the homepage.",
            initialValue: false,
        }),
        defineField({
            name: "breakingUntil",
            title: "Breaking until",
            type: "datetime",
            options: HARARE_TIME,
            fieldset: "homepage",
            description: "When the BREAKING label comes off. Usually a few hours to a day after publishing.",
            hidden: ({ document }: any) => !document?.breaking,
            validation: (Rule) =>
                Rule.custom((value: string | undefined, context: any) =>
                    context.document?.breaking && !value ? "Choose when the story stops being breaking news" : true,
                ),
        }),
        defineField({
            name: "archived",
            title: "Archive story",
            type: "boolean",
            description:
                "Moves the story from Latest news to the Archive and labels it “Archive”, for earlier reporting whose facts may have changed",
            initialValue: false,
        }),
        defineField({
            name: "tags",
            title: "Tags",
            type: "array",
            description:
                "People, places, organisations and running stories, e.g. “Uebert Angel”, “ZESA”, “Harare”, “2028 elections”. Stories that share tags are shown together as related reading, and a tag on three or more stories gets its own topic page in Google. Start typing to find a tag, or create a new one.",
            of: [{ type: "reference", to: { type: "tag" } }],
            validation: (Rule) => [
                Rule.unique().error("That tag is already on the story"),
                // A warning, not an error: editors can still publish
                Rule.min(1).warning("Add at least one tag (a person, place or organisation in the story) so it joins its topic page"),
            ],
        }),
        defineField({
            name: "content",
            title: "Story text",
            type: "array",
            validation: (Rule) => Rule.required().error("Add the story text before publishing"),
            of: [
                {
                    type: "block",
                    // The story's headline is the page's only H1, so text headings start at H2
                    styles: [
                        { title: "Normal", value: "normal" },
                        { title: "Heading", value: "h2" },
                        { title: "Subheading", value: "h3" },
                        { title: "Quote", value: "blockquote" },
                    ],
                },
                {
                    type: "image",
                    options: {
                        hotspot: true,
                    },
                    fields: [
                        {
                            name: "alt",
                            type: "string",
                            title: "Photo description",
                            description: "Describe the photo for readers who can't see it. Also helps Google Images.",
                            validation: (Rule) =>
                                Rule.custom((alt: string | undefined, context: any) =>
                                    context.parent?.asset && !alt?.trim() ? "Describe the photo before publishing" : true,
                                ),
                        },
                        {
                            name: "caption",
                            type: "string",
                            title: "Caption and credit",
                            description: "Shown under the photo, e.g. “Photo: supplied”",
                        },
                    ],
                },
            ],
        }),
        defineField({
            name: "sources",
            title: "Sources & further reading",
            type: "array",
            description: "Listed at the end of the story",
            of: [
                {
                    type: "object",
                    fields: [
                        { name: "title", title: "Title", type: "string", validation: (Rule) => Rule.required() },
                        {
                            name: "url",
                            title: "Link",
                            type: "url",
                            validation: (Rule) => Rule.required().uri({ scheme: ["http", "https"] }),
                        },
                    ],
                    preview: { select: { title: "title", subtitle: "url" } },
                },
            ],
        }),
        defineField({
            name: "submittedBy",
            title: "Submitted by",
            type: "reference",
            to: { type: "author" },
            description: "Set automatically when a writer submits this story from the /write portal",
            readOnly: true,
        }),
        // Review fields are only used while a submitted story is a draft. Publishing clears
        // them (sanity/actions/setPublishedAt.ts) so editor notes never become public.
        defineField({
            name: "reviewStatus",
            title: "Review",
            type: "string",
            fieldset: "review",
            options: {
                list: [
                    { title: "Waiting for your review", value: "submitted" },
                    { title: "Changes requested: sent back to the writer", value: "changesRequested" },
                ],
                layout: "radio",
            },
        }),
        defineField({
            name: "editorNote",
            title: "Note to the writer",
            type: "text",
            rows: 4,
            fieldset: "review",
            description: "What should they change? They get it by email and see it in the writer portal. Leave the story unpublished.",
            validation: (Rule) =>
                Rule.custom((note: string | undefined, context: any) =>
                    context.document?.reviewStatus === "changesRequested" && !note?.trim()
                        ? "Tell the writer what to change"
                        : true,
                ),
        }),
        defineField({
            // Set by the writer portal when the writer resubmits, so the editor can check the
            // changes against what they asked for. Cleared on publish.
            name: "previousEditorNote",
            title: "Your last note",
            type: "text",
            rows: 3,
            fieldset: "review",
            readOnly: true,
            description: "What you asked for last time. The writer has resubmitted since.",
            hidden: ({ document }: any) => !document?.previousEditorNote,
        }),
    ],

    fieldsets: [
        {
            name: "search",
            title: "Search engines",
            description:
                "How the story appears in Google and Bing. If the headline doesn't name who or what the story is about, write a plain Search headline that does, e.g. “Uebert Angel bail hearing”.",
            options: { collapsible: true, collapsed: false },
        },
        {
            name: "homepage",
            title: "Homepage placement",
            description: "Where the story appears on the homepage. Separate from the publish date, which never needs changing to move a story.",
            options: { collapsible: true, collapsed: false },
        },
        {
            name: "review",
            title: "Editor review",
            description: "Send this story back to the writer with a note, or publish it",
            hidden: ({ document }: any) => !document?.submittedBy,
        },
    ],

    preview: {
        select: {
            title: "title",
            author: "author.name",
            writer: "submittedBy.name",
            reviewStatus: "reviewStatus",
            placement: "placement",
            breaking: "breaking",
            breakingUntil: "breakingUntil",
            publishedAt: "publishedAt",
            media: "mainImage",
        },
        prepare(selection: Record<string, any>) {
            const { author, writer, reviewStatus, placement, breaking, breakingUntil, publishedAt, ...rest } = selection
            const scheduled =
                publishedAt > new Date().toISOString() &&
                `Scheduled for ${new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Harare", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(publishedAt))} CAT`
            const parts = [
                scheduled,
                breaking && breakingUntil > new Date().toISOString() && "BREAKING",
                placement === "lead" && "Lead story",
                placement === "top" && "Top story",
                reviewStatus === "changesRequested" && "Sent back",
                author && `by ${author}`,
                writer && writer !== author && `submitted by ${writer}`,
            ].filter(Boolean)
            return { ...rest, subtitle: parts.length ? parts.join(" · ") : undefined }
        },
    },
})
