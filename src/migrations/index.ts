import * as migration_20261215_155541 from './20261215_155541';
import * as migration_20261215_160123 from './20261215_160123';
import * as migration_20261215_161025 from './20261215_161025';
import * as migration_20261215_163730 from './20261215_163730';
import * as migration_20261215_165850 from './20261215_165850';
import * as migration_20261215_171830 from './20261215_171830';
import * as migration_20261215_175408 from './20261215_175408';
import * as migration_20261215_182146 from './20261215_182146';
import * as migration_20261215_185014 from './20261215_185014';
import * as migration_20261215_185236 from './20261215_185236';
import * as migration_20261216_080936 from './20261216_080936';
import * as migration_20261216_083328_medical_entity_registry from './20261216_083328_medical_entity_registry';
import * as migration_20261216_083417_entity_content_links from './20261216_083417_entity_content_links';
import * as migration_20261216_084217_structured_visuals from './20261216_084217_structured_visuals';
import * as migration_20261216_091624_evidence_claims from './20261216_091624_evidence_claims';
import * as migration_20261216_102325_clinical_review from './20261216_102325_clinical_review';
import * as migration_20261216_102930_clinical_approval_binding from './20261216_102930_clinical_approval_binding';

export const migrations = [
  {
    up: migration_20261215_155541.up,
    down: migration_20261215_155541.down,
    name: '20261215_155541',
  },
  {
    up: migration_20261215_160123.up,
    down: migration_20261215_160123.down,
    name: '20261215_160123',
  },
  {
    up: migration_20261215_161025.up,
    down: migration_20261215_161025.down,
    name: '20261215_161025',
  },
  {
    up: migration_20261215_163730.up,
    down: migration_20261215_163730.down,
    name: '20261215_163730',
  },
  {
    up: migration_20261215_165850.up,
    down: migration_20261215_165850.down,
    name: '20261215_165850',
  },
  {
    up: migration_20261215_171830.up,
    down: migration_20261215_171830.down,
    name: '20261215_171830',
  },
  {
    up: migration_20261215_175408.up,
    down: migration_20261215_175408.down,
    name: '20261215_175408',
  },
  {
    up: migration_20261215_182146.up,
    down: migration_20261215_182146.down,
    name: '20261215_182146',
  },
  {
    up: migration_20261215_185014.up,
    down: migration_20261215_185014.down,
    name: '20261215_185014',
  },
  {
    up: migration_20261215_185236.up,
    down: migration_20261215_185236.down,
    name: '20261215_185236',
  },
  {
    up: migration_20261216_080936.up,
    down: migration_20261216_080936.down,
    name: '20261216_080936',
  },
  {
    up: migration_20261216_083328_medical_entity_registry.up,
    down: migration_20261216_083328_medical_entity_registry.down,
    name: '20261216_083328_medical_entity_registry',
  },
  {
    up: migration_20261216_083417_entity_content_links.up,
    down: migration_20261216_083417_entity_content_links.down,
    name: '20261216_083417_entity_content_links',
  },
  {
    up: migration_20261216_084217_structured_visuals.up,
    down: migration_20261216_084217_structured_visuals.down,
    name: '20261216_084217_structured_visuals',
  },
  {
    up: migration_20261216_091624_evidence_claims.up,
    down: migration_20261216_091624_evidence_claims.down,
    name: '20261216_091624_evidence_claims',
  },
  {
    up: migration_20261216_102325_clinical_review.up,
    down: migration_20261216_102325_clinical_review.down,
    name: '20261216_102325_clinical_review',
  },
  {
    up: migration_20261216_102930_clinical_approval_binding.up,
    down: migration_20261216_102930_clinical_approval_binding.down,
    name: '20261216_102930_clinical_approval_binding'
  },
];
