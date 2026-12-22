(() => {
    /*
     * SydneyVowOnce
     *
     * 0.5.12 - 0.5.14 compatibility:
     * Remove the immediate persistent sync of an NPC's broken temple vow.
     * This restores the pre-0.5.3.0 behaviour: only the first time Sydney's
     * temple vow is broken (when the physical virginity is also taken) is
     * written back to the named NPC record. Later breaks only touch the
     * encounter copy, so the monthly temple inspection no longer repeats the
     * joint purification.
     */
    const TAG = '[SydneyVowOnce]';
    const PASSAGE_NAME = 'Widgets Combat';

    // Matches both 0.5.12/0.5.13 ($NPCName) and 0.5.14 (C.npc) forms:
    // <<if !$activeNightmare and ...>>
    //     <<set ... .virginity.temple to false>>
    // <</if>>
    const SYNC_BLOCK = /<<if !\$activeNightmare and [^\n]*?>>\s*<<set [^\n]*?\.virginity\.temple to false>>\s*<<\/if>>/g;

    function removeSyncBlock(content) {
        return content.replace(SYNC_BLOCK, '');
    }

    function patchWithRecommendedApi() {
        const modUtils = window.modUtils;
        const manager = window.modSC2DataManager;
        if (!modUtils || !manager || !manager.getSC2DataInfoAfterPatch ||
            !modUtils.replaceFollowSC2DataInfo) {
            return null;
        }

        const oldInfo = manager.getSC2DataInfoAfterPatch();
        if (!oldInfo || !oldInfo.cloneSC2DataInfo) {
            return null;
        }

        const newInfo = oldInfo.cloneSC2DataInfo();
        const passage = newInfo.passageDataItems.map.get(PASSAGE_NAME);
        if (!passage) {
            return { found: false, changed: false, method: 'clone' };
        }

        const before = passage.content;
        const after = removeSyncBlock(before);
        if (after === before) {
            return { found: true, changed: false, method: 'clone' };
        }

        passage.content = after;
        newInfo.passageDataItems.back2Array();
        modUtils.replaceFollowSC2DataInfo(newInfo, oldInfo);
        return { found: true, changed: true, method: 'clone' };
    }

    function patchWithLegacyApi() {
        const modUtils = window.modUtils;
        if (!modUtils || !modUtils.getPassageData || !modUtils.updatePassageData) {
            return { found: false, changed: false, method: 'legacy' };
        }

        const passage = modUtils.getPassageData(PASSAGE_NAME);
        if (!passage) {
            return { found: false, changed: false, method: 'legacy' };
        }

        const before = passage.content;
        const after = removeSyncBlock(before);
        if (after === before) {
            return { found: true, changed: false, method: 'legacy' };
        }

        modUtils.updatePassageData(passage.name, after, passage.tags, passage.id);
        return { found: true, changed: true, method: 'legacy' };
    }

    try {
        const result = patchWithRecommendedApi() || patchWithLegacyApi();

        if (!result.found) {
            console.warn(TAG, `Passage "${PASSAGE_NAME}" was not found; no changes were made.`);
            return Promise.resolve('not-found');
        }
        if (!result.changed) {
            console.warn(TAG, 'No matching temple-vow sync block was found. The game version may be unsupported or another mod may have changed this code.');
            return Promise.resolve('no-match');
        }

        console.log(TAG, `Removed the repeat Sydney temple-vow sync block (${result.method}).`);
        return Promise.resolve('patched');
    } catch (e) {
        console.error(TAG, 'Failed to patch the passage; the game is left unchanged.', e);
        return Promise.resolve('error');
    }
})();
