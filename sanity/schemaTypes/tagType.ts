import { TagsIcon } from '@sanity/icons'
import { defineField, defineType } from 'sanity'

// Tags group stories about the same person, place, organisation or running story. The website
// uses shared tags to choose related stories, puts them in each story's search keywords, and
// gives each tag a topic page at /topic/<slug> (in search results once it has 3 stories).
export default defineType({
  name: 'tag',
  title: 'Tag',
  type: 'document',
  icon: TagsIcon,
  fields: [
    defineField({
      name: 'title',
      title: 'Name',
      type: 'string',
      description: 'A person, place, organisation or running story, written as readers would search for it, e.g. “Uebert Angel”, “ZESA”.',
      validation: (Rule) => Rule.required().max(60),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      // Hidden: the topic page address is made from the name when the slug is empty
      // (slugify in lib/site/news.ts), so editors never need to fill it in
      hidden: true,
      options: { source: 'title', maxLength: 96 },
    }),
  ],
  preview: {
    select: { title: 'title', id: '_id' },
  },
  orderings: [{ title: 'Name', name: 'name', by: [{ field: 'title', direction: 'asc' }] }],
})
