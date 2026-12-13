/**
 * ============================================================================
 * 5. POOLED ENTITIES & PARTICLES (Snowballs, Candies, Gift Zones, Particle Pool)
 * ============================================================================
 */
class EntityManager {
    constructor(scene, sharedMaterials, lanes) {
        this.scene = scene;
        this.mats = sharedMaterials;
        this.lanes = lanes;

        this.hazards = [];
        this.collectibles = [];
        this.childrenZones = [];
        this.thrownGifts = [];
        this.elfPool = [];
        this.elfPoolReady = false;

        this._tempVec = new THREE.Vector3();
        this._tempQuat = new THREE.Quaternion();
        this._tempEuler = new THREE.Euler();
        this._initSharedAssets();
        this._initParticlePool(140);
        this._loadElfModel();
    }

    _loadElfModel() {
        if (window.winterLoader) {
            window.winterLoader.registerTask('elf_model', 'Preparing obstacles', 25);
        }
        if (typeof THREE.GLTFLoader !== 'function') {
            window.winterLoader?.completeTask('elf_model');
            return;
        }
        const loader = new THREE.GLTFLoader();
        if (typeof THREE.DRACOLoader === 'function') {
            const dracoLoader = new THREE.DRACOLoader();
            dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.1/');
            loader.setDRACOLoader(dracoLoader);
        }
        const onElfLoaded = (gltf) => {
                const model = gltf.scene;
                model.updateMatrixWorld(true);

                // Compute bounding box; guard against r128 SkinnedMesh/Armature 0.01 scale under-reporting
                const box = new THREE.Box3().setFromObject(model);
                const size = new THREE.Vector3();
                box.getSize(size);
                const rawHeight = size.y;

                // Double (2x) Elf scale (~2.16)
                const safeScale = rawHeight > 0.25 ? (2.16 / rawHeight) : 2.16;
                const wrapper = new THREE.Group();
                wrapper.add(model);
                wrapper.scale.setScalar(safeScale);
                wrapper.updateMatrixWorld(true);

                // Ground wrapper cleanly at y = 0
                model.position.set(0, 0, 0);

                model.traverse((child) => {
                    if (child.isMesh) {
                        const skipShadow = /teeth|tongue|eye|cornea|lash|brow/i.test(child.name);
                        child.castShadow = !skipShadow;
                        child.receiveShadow = false;
                        if (child.material && !/lash|hair|tear/i.test(child.name)) {
                            child.material.depthWrite = true;
                        }
                    }
                });

                // Pre-build a pool of 3 Elf instances once (zero runtime SkeletonUtils.clone hitches)
                for (let i = 0; i < 3; i++) {
                    const inst = i === 0
                        ? wrapper
                        : ((THREE.SkeletonUtils && typeof THREE.SkeletonUtils.clone === 'function')
                            ? THREE.SkeletonUtils.clone(wrapper)
                            : wrapper.clone());
                    const bones = this._extractElfBones(inst);
                    this.elfPool.push({ mesh: inst, bones, baseScale: wrapper.scale.x, inUse: false });
                }
                this.elfPoolReady = true;
                this._upgradeActiveZonesToElf();
        };

        if (window.winterLoader) {
            window.winterLoader.loadAssetWithRetry({
                key: 'elf_model',
                url: 'assets/elf/Elf_Glb/Elf.min.glb',
                loader,
                estimatedBytes: 275336,
                allowFallback: true,
                onSuccess: onElfLoaded
            });
        } else {
            loader.load('assets/elf/Elf_Glb/Elf.min.glb', onElfLoaded);
        }
    }

    _extractElfBones(elf) {
        const bones = {};
        const targetNames = new Set([
            'CC_Base_L_Upperarm', 'CC_Base_L_Forearm', 'CC_Base_L_Hand',
            'CC_Base_R_Upperarm', 'CC_Base_R_Forearm', 'CC_Base_R_Hand',
            'CC_Base_Spine02', 'CC_Base_Head'
        ]);
        elf.traverse((node) => {
            if (node.isBone && targetNames.has(node.name)) {
                bones[node.name] = {
                    bone: node,
                    restQuat: node.quaternion.clone()
                };
            }
        });
        return bones;
    }

    _acquirePooledElf() {
        if (!this.elfPoolReady) return null;
        for (let i = 0; i < this.elfPool.length; i++) {
            if (!this.elfPool[i].inUse) {
                this.elfPool[i].inUse = true;
                this.elfPool[i].mesh.position.set(0, 0, 0);
                this.elfPool[i].mesh.rotation.set(0, 0, 0);
                this.elfPool[i].mesh.scale.setScalar(this.elfPool[i].baseScale);
                return this.elfPool[i];
            }
        }
        return null;
    }

    _upgradeActiveZonesToElf() {
        for (let i = 0; i < this.childrenZones.length; i++) {
            const cz = this.childrenZones[i];
            if (cz.pooledElf) continue;
            const pooled = this._acquirePooledElf();
            if (!pooled) break;
            cz.group.remove(cz.child);
            cz.child = pooled.mesh;
            cz.elfBones = pooled.bones;
            cz.pooledElf = pooled;
            cz.group.add(cz.child);
        }
    }

    releaseChildZone(cz) {
        if (cz.pooledElf) {
            cz.group.remove(cz.pooledElf.mesh);
            cz.pooledElf.inUse = false;
            cz.pooledElf = null;
        }
        this.scene.remove(cz.group);
    }

    _initSharedAssets() {
        const snowballMaps = PBRTextureFactory.createSnowballMaps();
        this.matSnowball = new THREE.MeshStandardMaterial({
            map: snowballMaps.map,
            bumpMap: snowballMaps.bumpMap,
            bumpScale: 0.14,
            roughness: 0.72,
            metalness: 0.05
        });

        // Snowball geometries
        this.geoSnowballCore = new THREE.SphereGeometry(1.08, 22, 18);
        this.geoSnowballLump = new THREE.DodecahedronGeometry(0.32, 1);

        // Candy geometries
        this.geoCandyStem = new THREE.CylinderGeometry(0.11, 0.11, 0.85, 10);
        this.geoCandyHook = new THREE.TorusGeometry(0.22, 0.11, 10, 16, Math.PI);
        this.geoCandyDisc = new THREE.CylinderGeometry(0.46, 0.46, 0.16, 18);
        this.geoCandyRim = new THREE.TorusGeometry(0.48, 0.045, 8, 20);

        // Gift Zone geometries & materials
        this.geoOuterRing = new THREE.RingGeometry(1.0, 1.4, 28);
        this.geoInnerDisk = new THREE.CircleGeometry(1.0, 24);
        this.matOuterRing = new THREE.MeshBasicMaterial({
            color: 0xfbbf24,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.85
        });
        this.matInnerDisk = new THREE.MeshBasicMaterial({
            color: 0xfef08a,
            transparent: true,
            opacity: 0.25
        });

        // Child shared geometries & materials
        this.parkaMats = [0x2563eb, 0x7c3aed, 0xdb2777, 0x059669, 0xd97706].map(
            c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 })
        );
        this.matKnitHat = new THREE.MeshStandardMaterial({
            color: 0xe11d48,
            bumpMap: this.mats.sherpaBump,
            bumpScale: 0.03,
            roughness: 0.8
        });
        this.matSkin = new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.55 });
        this.geoParka = new THREE.ConeGeometry(0.44, 0.98, 14);
        this.geoScarf = new THREE.TorusGeometry(0.24, 0.08, 8, 16);
        this.geoChildHead = new THREE.SphereGeometry(0.28, 14, 14);
        this.geoKnitHat = new THREE.SphereGeometry(0.295, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
        this.geoPomPom = new THREE.SphereGeometry(0.095, 8, 8);
        this.geoChildArm = new THREE.CylinderGeometry(0.08, 0.09, 0.44, 8);

        // Gift box shared geometries & materials
        this.giftBoxMats = [0xef4444, 0x10b981, 0x3b82f6].map(
            c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, metalness: 0.1 })
        );
        this.geoGiftBox = new THREE.BoxGeometry(0.5, 0.5, 0.5);
        this.geoRibbon1 = new THREE.BoxGeometry(0.53, 0.53, 0.11);
        this.geoRibbon2 = new THREE.BoxGeometry(0.11, 0.53, 0.53);
    }

    _initParticlePool(poolSize) {
        this.geoParticle = new THREE.SphereGeometry(1, 6, 6);
        this.particleMaterials = {
            0xffffff: new THREE.MeshBasicMaterial({ color: 0xffffff }),
            0xf1f5f9: new THREE.MeshBasicMaterial({ color: 0xf1f5f9 }),
            0xe2e8f0: new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }),
            0xfbbf24: new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
            0xfef08a: new THREE.MeshBasicMaterial({ color: 0xfef08a })
        };
        this.particlePool = [];
        for (let i = 0; i < poolSize; i++) {
            const mesh = new THREE.Mesh(this.geoParticle, this.particleMaterials[0xffffff]);
            mesh.visible = false;
            this.scene.add(mesh);
            this.particlePool.push({
                mesh,
                vel: new THREE.Vector3(),
                life: 0,
                baseSize: 0.1,
                active: false
            });
        }
        this.poolCursor = 0;
    }

    spawnParticles(x, y, z, colorHex, count = 16, speedScale = 1.0, size = 0.1) {
        const mat = this.particleMaterials[colorHex] || this.particleMaterials[0xffffff];
        let spawned = 0;
        const len = this.particlePool.length;
        for (let tries = 0; tries < len && spawned < count; tries++) {
            const idx = (this.poolCursor + tries) % len;
            const p = this.particlePool[idx];
            if (!p.active || tries > len - count) {
                p.active = true;
                p.life = 0.48 + Math.random() * 0.28;
                p.baseSize = size;
                p.mesh.material = mat;
                p.mesh.position.set(x, y, z);
                p.mesh.scale.setScalar(size);
                p.mesh.visible = true;

                const angle = Math.random() * Math.PI * 2;
                const up = (0.35 + Math.random() * 0.85) * 6.5 * speedScale;
                const spd = (2 + Math.random() * 5.2) * speedScale;
                p.vel.set(Math.cos(angle) * spd, up, Math.sin(angle) * spd);
                spawned++;
            }
        }
        this.poolCursor = (this.poolCursor + spawned) % len;
    }

    spawnGiantSnowball(laneIdx, zPos, rollSpeed) {
        const radius = 1.08;
        const group = new THREE.Group();

        const core = new THREE.Mesh(this.geoSnowballCore, this.matSnowball);
        core.castShadow = true;
        core.receiveShadow = true;
        group.add(core);

        for (let i = 0; i < 7; i++) {
            const lump = new THREE.Mesh(this.geoSnowballLump, this.matSnowball);
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI;
            lump.position.set(
                (radius - 0.08) * Math.sin(phi) * Math.cos(theta),
                (radius - 0.08) * Math.cos(phi),
                (radius - 0.08) * Math.sin(phi) * Math.sin(theta)
            );
            lump.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
            group.add(lump);
        }

        group.position.set(this.lanes[laneIdx], radius, zPos);
        this.scene.add(group);

        this.hazards.push({
            mesh: group,
            radius,
            laneIdx,
            rollSpeed,
            bouncePhase: Math.random() * Math.PI * 2,
            trailTimer: 0
        });
    }

    spawnCandy(laneIdx, zPos, yPos = 1.1) {
        const group = new THREE.Group();
        const isCane = Math.random() > 0.45;

        if (isCane) {
            const stem = new THREE.Mesh(this.geoCandyStem, this.mats.matCandyGloss);
            stem.position.y = -0.1;
            group.add(stem);

            const hook = new THREE.Mesh(this.geoCandyHook, this.mats.matCandyGloss);
            hook.position.set(0.22, 0.32, 0);
            group.add(hook);
        } else {
            const disc = new THREE.Mesh(this.geoCandyDisc, this.mats.matCandyGloss);
            disc.rotation.x = Math.PI / 2;
            group.add(disc);

            const rim = new THREE.Mesh(this.geoCandyRim, this.mats.matGoldMetallic);
            group.add(rim);
        }

        group.position.set(this.lanes[laneIdx], yPos, zPos);
        this.scene.add(group);

        this.collectibles.push({
            mesh: group,
            baseY: yPos,
            phase: Math.random() * Math.PI * 2,
            collected: false
        });
    }

    spawnChildInGiftZone(laneIdx, zPos) {
        const group = new THREE.Group();
        group.position.set(this.lanes[laneIdx], 0, zPos);

        const outerRing = new THREE.Mesh(this.geoOuterRing, this.matOuterRing);
        outerRing.rotation.x = -Math.PI / 2;
        outerRing.position.y = 0.03;
        group.add(outerRing);

        const innerDisk = new THREE.Mesh(this.geoInnerDisk, this.matInnerDisk);
        innerDisk.rotation.x = -Math.PI / 2;
        innerDisk.position.y = 0.025;
        group.add(innerDisk);

        let child;
        let elfBones = null;
        const pooledElf = this._acquirePooledElf();

        if (pooledElf) {
            child = pooledElf.mesh;
            elfBones = pooledElf.bones;
        } else {
            child = new THREE.Group();
            const matParka = this.parkaMats[Math.floor(Math.random() * this.parkaMats.length)];

            const parka = new THREE.Mesh(this.geoParka, matParka);
            parka.position.y = 0.56;
            parka.castShadow = true;
            child.add(parka);

            const scarf = new THREE.Mesh(this.geoScarf, this.mats.matSherpaFur);
            scarf.rotation.x = Math.PI / 2;
            scarf.position.y = 0.96;
            child.add(scarf);

            const head = new THREE.Mesh(this.geoChildHead, this.matSkin);
            head.position.y = 1.18;
            head.castShadow = true;
            child.add(head);

            const knitHat = new THREE.Mesh(this.geoKnitHat, this.matKnitHat);
            knitHat.position.y = 1.21;
            child.add(knitHat);

            const pomPom = new THREE.Mesh(this.geoPomPom, this.mats.matSherpaFur);
            pomPom.position.y = 1.51;
            child.add(pomPom);

            [-0.36, 0.36].forEach(ax => {
                const arm = new THREE.Mesh(this.geoChildArm, matParka);
                arm.position.set(ax, 0.86, 0.1);
                arm.rotation.z = ax < 0 ? 0.7 : -0.7;
                child.add(arm);
            });
            child.scale.setScalar(0.70);
        }

        group.add(child);
        this.scene.add(group);

        this.childrenZones.push({
            group,
            child,
            elfBones,
            pooledElf,
            outerRing,
            laneIdx,
            gifted: false,
            jumpPhase: 0,
            gesturePhase: Math.random() * Math.PI * 2
        });
    }

    _applyBoneOffset(entry, rx, ry, rz) {
        if (!entry) return;
        this._tempEuler.set(rx, ry, rz, 'XYZ');
        this._tempQuat.setFromEuler(this._tempEuler);
        entry.bone.quaternion.copy(entry.restQuat).multiply(this._tempQuat);
    }

    updateElfGestures(time) {
        for (let i = 0; i < this.childrenZones.length; i++) {
            const cz = this.childrenZones[i];
            if (!cz.elfBones) continue;

            const wave = Math.sin(time * 7.5 + cz.gesturePhase);
            const beckon = Math.cos(time * 7.5 + cz.gesturePhase);

            if (!cz.gifted) {
                // Both hands raised & waving forward seeking help from Santa
                this._applyBoneOffset(cz.elfBones.CC_Base_L_Upperarm, -1.35 + wave * 0.16, 0.25, -0.85 + wave * 0.22);
                this._applyBoneOffset(cz.elfBones.CC_Base_L_Forearm, -0.55 + beckon * 0.28, 0.0, -0.35);
                this._applyBoneOffset(cz.elfBones.CC_Base_L_Hand, wave * 0.25, 0.0, beckon * 0.3);

                this._applyBoneOffset(cz.elfBones.CC_Base_R_Upperarm, -1.35 - wave * 0.16, -0.25, 0.85 - wave * 0.22);
                this._applyBoneOffset(cz.elfBones.CC_Base_R_Forearm, -0.55 - beckon * 0.28, 0.0, 0.35);
                this._applyBoneOffset(cz.elfBones.CC_Base_R_Hand, -wave * 0.25, 0.0, -beckon * 0.3);

                this._applyBoneOffset(cz.elfBones.CC_Base_Spine02, 0.12, 0, wave * 0.06);
                this._applyBoneOffset(cz.elfBones.CC_Base_Head, -0.18 + beckon * 0.06, wave * 0.08, 0);
            } else {
                // Joyful celebration wave after receiving gift
                const cheer = Math.sin(time * 13 + cz.gesturePhase);
                this._applyBoneOffset(cz.elfBones.CC_Base_L_Upperarm, -1.9, 0, -0.55 + cheer * 0.35);
                this._applyBoneOffset(cz.elfBones.CC_Base_L_Forearm, -0.3, 0, -0.2 + cheer * 0.25);
                this._applyBoneOffset(cz.elfBones.CC_Base_R_Upperarm, -1.9, 0, 0.55 - cheer * 0.35);
                this._applyBoneOffset(cz.elfBones.CC_Base_R_Forearm, -0.3, 0, 0.2 - cheer * 0.25);
            }
        }
    }

    launchSpinningGiftBox(x, y, z, targetGroup) {
        const boxGroup = new THREE.Group();
        const boxMat = this.giftBoxMats[Math.floor(Math.random() * this.giftBoxMats.length)];
        const box = new THREE.Mesh(this.geoGiftBox, boxMat);
        box.castShadow = true;
        boxGroup.add(box);

        const r1 = new THREE.Mesh(this.geoRibbon1, this.mats.matGoldMetallic);
        const r2 = new THREE.Mesh(this.geoRibbon2, this.mats.matGoldMetallic);
        boxGroup.add(r1, r2);

        boxGroup.position.set(x, y, z);
        this.scene.add(boxGroup);

        this.thrownGifts.push({
            mesh: boxGroup,
            startPos: new THREE.Vector3(x, y, z),
            targetGroup,
            progress: 0
        });
    }

    updateParticlesAndGifts(dt) {
        for (let i = this.thrownGifts.length - 1; i >= 0; i--) {
            const tg = this.thrownGifts[i];
            tg.progress += dt * 4.0;
            if (tg.progress >= 1) {
                this.scene.remove(tg.mesh);
                this.thrownGifts.splice(i, 1);
            } else {
                this._tempVec.set(tg.targetGroup.position.x, 1.05, tg.targetGroup.position.z);
                tg.mesh.position.lerpVectors(tg.startPos, this._tempVec, tg.progress);
                tg.mesh.position.y += Math.sin(tg.progress * Math.PI) * 2.3;
                tg.mesh.rotation.x += dt * 11;
                tg.mesh.rotation.y += dt * 11;
            }
        }

        for (let i = 0; i < this.particlePool.length; i++) {
            const p = this.particlePool[i];
            if (!p.active) continue;
            p.life -= dt;
            if (p.life <= 0) {
                p.active = false;
                p.mesh.visible = false;
            } else {
                p.mesh.position.addScaledVector(p.vel, dt);
                p.vel.y -= 15 * dt;
                p.mesh.scale.setScalar(Math.max(0.01, p.baseSize * p.life * 1.8));
            }
        }
    }

    clearAll() {
        this.hazards.forEach(h => this.scene.remove(h.mesh));
        this.hazards.length = 0;
        this.collectibles.forEach(c => this.scene.remove(c.mesh));
        this.collectibles.length = 0;
        this.childrenZones.forEach(cz => this.releaseChildZone(cz));
        this.childrenZones.length = 0;
        this.thrownGifts.forEach(tg => this.scene.remove(tg.mesh));
        this.thrownGifts.length = 0;
        for (let i = 0; i < this.particlePool.length; i++) {
            this.particlePool[i].active = false;
            this.particlePool[i].mesh.visible = false;
        }
    }
}
