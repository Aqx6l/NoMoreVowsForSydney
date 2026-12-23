(() => {
    /*
     * NoMoreVowsForSydney — passage patches.
     *
     * Settings are ordinary SugarCube story variables, so they are stored per save.
     * Defaults (when the variables are still undefined) are:
     *   $options.nmvfsDisableSydneyVow = true   (option 1 on)
     *   $options.nmvfsDisablePlayerVow = false  (option 2 off)
     *
     * Without Maplebirch the variables are never created, so the guards fall back
     * to the previous behaviour of this mod: option 1 on, option 2 off.
     */
    const TAG = '[NoMoreVowsForSydney]';

    // 0.5.12/0.5.13 use $NPCName, 0.5.14 uses C.npc.
    const SYNC_BLOCK = /^([ \t]*)<<if !\$activeNightmare and [^\n]*?>>[ \t]*\r?\n[ \t]*<<set [^\n]*?\.virginity\.temple to false>>[ \t]*\r?\n[ \t]*<<\/if>>/gm;

    // takeVirginity() uses $_taker; takeTempleVirginity() uses _args[0].
    const PLAYER_VOW_CONDITIONS = [
        {
            from: '<<if $player.virginity.temple is true and (_args[1] is "vaginal" or _args[1] is "penile") and $templePromised isnot $_taker>>',
            to: '<<if $player.virginity.temple is true and (_args[1] is "vaginal" or _args[1] is "penile") and $templePromised isnot $_taker and !($options.nmvfsDisablePlayerVow is true and $_taker is "Sydney" and $sydneySeen and $sydneySeen.includes("punishment"))>>'
        },
        {
            from: '<<if $player.virginity.temple is true and (_args[1] is "vaginal" or _args[1] is "penile") and $templePromised isnot _args[0]>>',
            to: '<<if $player.virginity.temple is true and (_args[1] is "vaginal" or _args[1] is "penile") and $templePromised isnot _args[0] and !($options.nmvfsDisablePlayerVow is true and _args[0] is "Sydney" and $sydneySeen and $sydneySeen.includes("punishment"))>>'
        }
    ];

    const PLAYER_WARNING_CONDITION = '<<elseif $player.virginity.temple is true and $templePromised isnot _args[0]>>';
    const PLAYER_WARNING_CONDITION_PATCHED = '<<elseif $player.virginity.temple is true and $templePromised isnot _args[0] and !($options.nmvfsDisablePlayerVow is true and _args[0] is "Sydney" and $sydneySeen and $sydneySeen.includes("punishment"))>>';

    const SYDNEY_TROUBLE_CONDITION = '<<if (($penisfucked is 1 and ($penisstate isnot "otheranus" or $temple_rank isnot undefined)) or $vaginafucked is 1 or $anusfucked is 1) and !$prayerRoom and $templePromised isnot "Sydney">>';
    const SYDNEY_TROUBLE_CONDITION_PATCHED = '<<if (($penisfucked is 1 and ($penisstate isnot "otheranus" or $temple_rank isnot undefined)) or $vaginafucked is 1 or $anusfucked is 1) and !$prayerRoom and $templePromised isnot "Sydney" and !($player.virginity.temple is true and C.npc.Sydney.virginity.temple is true and $sydneySeen and $sydneySeen.includes("punishment"))>>';

    function patchWidgetsCombat(content) {
        let out = content;

        // Option 1: skip the immediate persistent write-back when it is enabled.
        // The original later sync (inside the physical-virginity branch) is kept,
        // so the first break is still written to the named NPC.
        if (!out.includes('$options.nmvfsDisableSydneyVow')) {
            out = out.replace(SYNC_BLOCK, (match, indent) => `${indent}<<if $options.nmvfsDisableSydneyVow is false>>\n${match}\n${indent}<</if>>`);
        }

        // Option 2: sex with Sydney does not break the PC's temple vow after the
        // first joint punishment. Sex with anyone else still does.
        for (const condition of PLAYER_VOW_CONDITIONS) {
            if (!out.includes(condition.to)) {
                out = out.split(condition.from).join(condition.to);
            }
        }

        return out;
    }

    function patchWidgetsText(content) {
        if (content.includes(PLAYER_WARNING_CONDITION_PATCHED)) return content;
        return content.split(PLAYER_WARNING_CONDITION).join(PLAYER_WARNING_CONDITION_PATCHED);
    }

    function patchWidgetsSydney(content) {
        if (content.includes(SYDNEY_TROUBLE_CONDITION_PATCHED)) return content;
        return content.split(SYDNEY_TROUBLE_CONDITION).join(SYDNEY_TROUBLE_CONDITION_PATCHED);
    }

    const PASSAGE_PATCHES = [
        { name: 'Widgets Combat', patch: patchWidgetsCombat },
        { name: 'Widgets Text', patch: patchWidgetsText },
        { name: 'Widgets Sydney', patch: patchWidgetsSydney }
    ];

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
        let foundAny = false;
        let changedAny = false;
        const missing = [];

        for (const item of PASSAGE_PATCHES) {
            const passage = newInfo.passageDataItems.map.get(item.name);
            if (!passage) {
                missing.push(item.name);
                continue;
            }
            foundAny = true;
            const before = passage.content;
            const after = item.patch(before);
            if (after !== before) {
                passage.content = after;
                changedAny = true;
            }
        }

        if (!changedAny) {
            return { found: foundAny, changed: false, method: 'clone', missing };
        }

        newInfo.passageDataItems.back2Array();
        modUtils.replaceFollowSC2DataInfo(newInfo, oldInfo);
        return { found: true, changed: true, method: 'clone', missing };
    }

    function patchWithLegacyApi() {
        const modUtils = window.modUtils;
        if (!modUtils || !modUtils.getPassageData || !modUtils.updatePassageData) {
            return { found: false, changed: false, method: 'legacy', missing: [] };
        }

        let foundAny = false;
        let changedAny = false;
        const missing = [];

        for (const item of PASSAGE_PATCHES) {
            const passage = modUtils.getPassageData(item.name);
            if (!passage) {
                missing.push(item.name);
                continue;
            }
            foundAny = true;
            const before = passage.content;
            const after = item.patch(before);
            if (after !== before) {
                modUtils.updatePassageData(passage.name, after, passage.tags, passage.id);
                changedAny = true;
            }
        }

        return { found: foundAny, changed: changedAny, method: 'legacy', missing };
    }

    try {
        const result = patchWithRecommendedApi() || patchWithLegacyApi();

        if (result.missing && result.missing.length) {
            console.warn(TAG, 'Some passages were not found, so only part of the patch was applied:', result.missing);
        }
        if (!result.found) {
            console.warn(TAG, 'No target passages were found; no changes were made.');
            return Promise.resolve('not-found');
        }
        if (!result.changed) {
            console.warn(TAG, 'No matching code was found. The game version may be unsupported, or another mod may have changed the code.');
            return Promise.resolve('no-match');
        }

        console.log(TAG, `Passage patches applied (${result.method}).`);
        return Promise.resolve('patched');
    } catch (e) {
        console.error(TAG, 'Failed to patch passages; the game is left unchanged.', e);
        return Promise.resolve('error');
    }
})();
