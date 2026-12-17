# Audio service

## Microsoft Azure

| Reading | Azure voice | Prosody rate |
| --- | --- | --- |
| All six Ashkenazi styles | `pl-PL-MarekNeural` | `0.60` |
| Amsterdam passages requiring a nasal ayin outside the recorded Shema opening | `nl-NL-FennaNeural` | `-50%` |
| Other Azure readings | `he-IL-HilaNeural` | `-50%` |

Azure returns a 24 kHz, 48 kbit/s mono MP3. Each style supplies its own
IPA pronunciation and stress. For the `ashkenazi` profile the Worker adapts
the sounds to Marek’s Polish phoneme set and sends the pronunciation inline
with a Latin spelling of each word. The debug lexicon preserves the source
IPA. The SSML contains the exact Polish phonemes and pauses used for playback.

Before synthesis, the browser and Worker both remove non-Hebrew content and
unknown Hebrew words that contain no actual vowel point. Unvocalized forms in
the application's known-pronunciation dictionary are retained with their
predefined IPA. Dagesh, shin/sin dots, trope, and meteg alone do not otherwise
make a word vocalized. Relevant punctuation is retained for pacing, while the
displayed source and transliteration remain unchanged.

The voice reads each sentence continuously. Ordinary word boundaries use spaces
and punctuation retains its own timing. Words joined by a Hebrew maqaf are submitted as one grapheme with one combined
IPA lexicon entry. No space or SSML break is inserted at the maqaf, and primary
stress is retained only on the final component of the compound.

The Worker holds the Azure credential. For Hila and Fenna it creates a short-lived
pronunciation lexicon for Azure to retrieve and deletes that serving copy
after synthesis. Azure fetches the lexicon from the existing `workers.dev`
hostname because the public site's Cloudflare browser challenge can block
automated requests. Keep that hostname enabled for the lexicon route. For
debugging, the Worker also stores the exact lexicon and SSML in R2
under the `debug/` prefix. Audio made from unchanged Sefaria imports is stored
in R2; audio made from pasted or edited Hebrew is not stored.

## Amazon Polly

Syrian Sephardi uses Hala, the Gulf Arabic neural voice, at 65% and 24 kHz.
See the [personal AWS setup](aws/README.md) for the limited synthesis policy and
Worker secrets. The Worker signs requests with aws4fetch using a dedicated IAM
user's keys. When a role is configured, it requires a successful role session
and signs Polly requests with temporary credentials. Each word has inline IPA
and an Arabic-script carrier. Long passages
are split at word boundaries to meet the Polly request limits. The Worker joins
the MP3 frames into a single recording and keeps only the first ID3 header.
Each SSML document has its own debug file. The associated lexicon records the
Hebrew and source IPA for diagnosis and stays in R2.

## Cloudflare setup

1. In **R2 Object Storage**, create a bucket named
   `hebrew-transliterator-audio`.
2. In the `hebrew-transliterator` Worker, add encrypted secrets named
   `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`. The region is the short Azure
   resource region, such as `eastus`, not a full URL.
3. Deploy the repository. `wrangler.jsonc` binds the bucket as `AUDIO_BUCKET`
   and limits new synthesis attempts to 10 per visitor per minute.

Do not put the Azure key in Git, JavaScript, `wrangler.jsonc`, or a Cloudflare
plain-text variable.

## Cache identity

The R2 object name is SHA-256 over the normalized Hebrew plus the fixed voice,
rate, output format, tzere choice, pronunciation-rules version, and the normalized word-to-IPA mapping. Whitespace
is collapsed to a single space rather than deleted because word boundaries can
change speech. When pronunciation rules change, increment the Worker rules
version so old audio cannot be mistaken for the new rendering.

The AudioCoordinator Durable Object serializes cache misses and reference updates for each content hash. Ordinary hits with an existing reference are served directly from R2. The binding and SQLite class migration are declared in wrangler.jsonc.

Sefaria audio objects store the imported reference in the
`sefariaReferences` custom-metadata field. If identical text is imported from
more than one reference, the field keeps a compact ` | `-separated list while
the audio itself remains shared. Hebrew text is never stored in object metadata.

## Debug artifacts

Every new synthesis attempt saves the lexicon and speech instructions under the
same content hash used by the corresponding audio key.

```text
debug/lexicons/<hash>.xml
debug/ssml/<hash>.ssml
```

Both objects contain metadata for the audio key, source type, Sefaria reference
when applicable, rules version, voice, rate, tzere option, and creation time.
The files themselves contain the Hebrew and IPA submitted for speech, including
for arbitrary pasted or edited Hebrew. Configure an R2 lifecycle rule for the
`debug/` prefix to delete these objects after the desired short retention
period. The audio endpoint continues to work if a debug-artifact write fails.

## Analytics

`audio_generated` counts completed recordings across both providers and excludes R2 cache hits.
`audio_listened` and `audio_downloaded` count user actions. Each carries only
`sefaria` or `arbitrary`; no text, reference, hash, or filename is included.
Queries are in `docs/ANALYTICS_SCHEMA.md`.
