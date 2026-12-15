/* ==========================================
   ABOUT PAGE CONTROLLER (pages/about.html)
   ========================================== */
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', async () => {
        const data = await RoomstoreStore.loadStorefront();
        const about = data?.settings?.about || {};
        const general = data?.settings?.general || {};
        const businessName = general.businessName || 'Furniture Roomstore';

        if (about.bannerImage && RoomstoreAPI.isSafeUrl(about.bannerImage)) {
            document.getElementById('aboutBannerImg').src = about.bannerImage;
        }
        if (about.secondaryImage && RoomstoreAPI.isSafeUrl(about.secondaryImage)) {
            document.getElementById('aboutSecondaryImg').src = about.secondaryImage;
        }

        document.getElementById('aboutPromoEyebrow').textContent = about.promoEyebrow || businessName;
        document.getElementById('aboutPromoTitle').textContent = about.promoTitle || 'Thoughtful furniture and reliable electronics for every room.';
        document.getElementById('aboutStoryTitle').textContent = about.storyTitle || `About ${businessName}`;

        const storyBody = document.getElementById('aboutStoryParagraphs');
        storyBody.replaceChildren();
        const paragraphs = Array.isArray(about.storyParagraphs) && about.storyParagraphs.length
            ? about.storyParagraphs
            : [`${businessName} offers furniture and home electronics with direct customer assistance.`];
        paragraphs.forEach(text => {
            const p = document.createElement('p');
            p.textContent = text;
            storyBody.appendChild(p);
        });

        if (about.mission || about.vision) {
            const mvWrap = document.getElementById('aboutMissionVision');
            mvWrap.hidden = false;
            document.getElementById('aboutMissionText').textContent = about.mission || '';
            document.getElementById('aboutVisionText').textContent = about.vision || '';
        }

        const valuesStrip = document.getElementById('aboutValuesStrip');
        valuesStrip.replaceChildren();
        (about.values || []).forEach(v => {
            const box = document.createElement('div');
            box.className = 'feature-box';
            const iconWrap = document.createElement('div');
            iconWrap.className = 'feature-icon';
            iconWrap.style.cssText = 'width:56px;height:56px;font-size:22px;';
            const icon = document.createElement('i');
            icon.className = `fa-solid ${/^fa-[a-z0-9-]+$/i.test(v.icon || '') ? v.icon : 'fa-star'}`;
            iconWrap.appendChild(icon);
            const h4 = document.createElement('h4');
            h4.textContent = v.title || '';
            const p = document.createElement('p');
            p.textContent = v.text || '';
            box.append(iconWrap, h4, p);
            valuesStrip.appendChild(box);
        });
    });
})();
