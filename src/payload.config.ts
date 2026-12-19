import { localCsrfOrigins } from './utils/local-origin'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { fa } from '@payloadcms/translations/languages/fa'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { ResearchEvidence } from './collections/ResearchEvidence'
import { ContentReviews } from './collections/ContentReviews'
import { ScientificArticles } from './collections/ScientificArticles'
import { MedicalNews } from './collections/MedicalNews'
import { NavigationMenus } from './collections/NavigationMenus'
import { NavigationMenuItems } from './collections/NavigationMenuItems'
import { Taxonomies } from './collections/Taxonomies'
import { MedicalEntities } from './collections/MedicalEntities'
import { StructuredVisuals } from './collections/StructuredVisuals'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  csrf: localCsrfOrigins(process.env.BEHSAN_LOCAL_ORIGIN),
  i18n: { fallbackLanguage: 'fa', supportedLanguages: { fa } },
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Users, Media, Pages, ResearchEvidence, ContentReviews, ScientificArticles, MedicalNews, NavigationMenus, NavigationMenuItems, Taxonomies, MedicalEntities, StructuredVisuals],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || '',
    },
    push: false,
  }),
  sharp,
  plugins: [],
})


