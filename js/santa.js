/**
 * ============================================================================
 * 3. HIGH-DETAIL 3D SANTA CLAUS CHARACTER & KINEMATICS
 * ============================================================================
 */
function createDetailedSanta(sharedMaterials) {
    const { velvetMaps, matSherpaFur, matGoldMetallic } = sharedMaterials;
    const root = new THREE.Group();

    const matVelvetCoat = new THREE.MeshStandardMaterial({
        map: velvetMaps.map,
        bumpMap: velvetMaps.bumpMap,
        bumpScale: 0.028,
        roughness: 0.68,
        metalness: 0.06
    });

    const matSkin = new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.52 });
    const matGlossLeather = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.22, metalness: 0.25 });
    const matRosyCheek = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.62 });
    const matEye = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.12 });
    const matEyeSpark = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // Squash & Stretch Wrapper
    const squashGroup = new THREE.Group();
    root.add(squashGroup);

    // Torso Pivot
    const bodyGroup = new THREE.Group();
    bodyGroup.position.y = 1.06;
    squashGroup.add(bodyGroup);

    // Plump Velvet Coat
    const torsoGeo = new THREE.SphereGeometry(0.76, 24, 20);
    torsoGeo.scale(1.06, 1.15, 0.96);
    const torso = new THREE.Mesh(torsoGeo, matVelvetCoat);
    torso.castShadow = true;
    bodyGroup.add(torso);

    // Puffy Sherpa Coat Hem
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.15, 14, 28), matSherpaFur);
    hem.rotation.x = Math.PI / 2;
    hem.position.y = -0.58;
    hem.castShadow = true;
    bodyGroup.add(hem);

    // Front Vertical Sherpa Placket + Gold Buttons
    const frontPlacket = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.12, 0.13), matSherpaFur);
    frontPlacket.position.set(0, -0.05, 0.68);
    bodyGroup.add(frontPlacket);

    [0.25, 0.02].forEach(by => {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), matGoldMetallic);
        btn.position.set(0, by, 0.74);
        bodyGroup.add(btn);
    });

    // Glossy Black Leather Belt & Metallic Gold Buckle
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.77, 0.77, 0.21, 26), matGlossLeather);
    belt.scale.set(1.06, 1, 0.97);
    belt.position.y = -0.18;
    bodyGroup.add(belt);

    const buckleOuter = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.27, 0.11), matGoldMetallic);
    buckleOuter.position.set(0, -0.18, 0.73);
    bodyGroup.add(buckleOuter);

    const buckleInner = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.15, 0.13), matGlossLeather);
    buckleInner.position.set(0, -0.18, 0.735);
    bodyGroup.add(buckleInner);

    // Head & Expressive Face
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.98, 0.04);
    bodyGroup.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 22, 20), matSkin);
    head.castShadow = true;
    headGroup.add(head);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 14), matRosyCheek);
    nose.position.set(0, -0.02, 0.46);
    headGroup.add(nose);

    [-0.19, 0.19].forEach(side => {
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), matRosyCheek);
        cheek.position.set(side, -0.07, 0.39);
        headGroup.add(cheek);

        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), matEye);
        eye.position.set(side * 0.82, 0.1, 0.42);
        headGroup.add(eye);

        const eyeSpark = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), matEyeSpark);
        eyeSpark.position.set(side * 0.82 + 0.015, 0.115, 0.46);
        headGroup.add(eyeSpark);

        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.04, 0.05), matSherpaFur);
        brow.position.set(side * 0.82, 0.18, 0.42);
        brow.rotation.z = side < 0 ? 0.18 : -0.18;
        headGroup.add(brow);
    });

    // Layered White Beard & Curled Mustache
    const beardCore = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 18), matSherpaFur);
    beardCore.scale.set(1.04, 1.18, 0.84);
    beardCore.position.set(0, -0.25, 0.22);
    beardCore.castShadow = true;
    headGroup.add(beardCore);

    const beardTip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.42, 14), matSherpaFur);
    beardTip.rotation.x = Math.PI - 0.25;
    beardTip.position.set(0, -0.58, 0.26);
    headGroup.add(beardTip);

    [-0.14, 0.14].forEach(mx => {
        const stache = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), matSherpaFur);
        stache.scale.set(1.35, 0.72, 0.85);
        stache.position.set(mx, -0.1, 0.43);
        stache.rotation.z = mx < 0 ? 0.28 : -0.28;
        headGroup.add(stache);
    });

    // Soft-Body-Simulated Red Santa Hat with Golden Bell
    const hatTrim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.12, 14, 26), matSherpaFur);
    hatTrim.rotation.x = Math.PI / 2 - 0.15;
    hatTrim.position.set(0, 0.32, -0.02);
    headGroup.add(hatTrim);

    const hatBaseCone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.62, 20), matVelvetCoat);
    hatBaseCone.position.set(0, 0.6, -0.08);
    hatBaseCone.rotation.x = -0.22;
    hatBaseCone.castShadow = true;
    headGroup.add(hatBaseCone);

    const hatTipPivot = new THREE.Group();
    hatTipPivot.position.set(0, 0.84, -0.18);
    headGroup.add(hatTipPivot);

    const hatTailCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 16), matVelvetCoat);
    hatTailCone.position.set(0, 0.08, -0.24);
    hatTailCone.rotation.x = -1.18;
    hatTipPivot.add(hatTailCone);

    const goldenBell = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), matGoldMetallic);
    goldenBell.position.set(0, -0.05, -0.5);
    hatTipPivot.add(goldenBell);

    // Sculpted Arms & Mittens
    function createArm(side) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.77, 0.44, 0);

        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.58, 14), matVelvetCoat);
        sleeve.position.y = -0.26;
        sleeve.castShadow = true;
        pivot.add(sleeve);

        const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.075, 12, 18), matSherpaFur);
        cuff.rotation.x = Math.PI / 2;
        cuff.position.y = -0.54;
        pivot.add(cuff);

        const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 14), matSherpaFur);
        mitten.scale.set(0.95, 1.18, 0.95);
        mitten.position.y = -0.68;
        pivot.add(mitten);

        const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), matSherpaFur);
        thumb.position.set(-side * 0.14, -0.64, 0.1);
        pivot.add(thumb);

        bodyGroup.add(pivot);
        return pivot;
    }
    const leftArm = createArm(-1);
    const rightArm = createArm(1);

    // Sturdy Boots & Legs
    function createLeg(side) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.34, 0.55, 0);

        const trouser = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.34, 14), matVelvetCoat);
        trouser.position.y = -0.15;
        pivot.add(trouser);

        const bootCuff = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 10, 16), matSherpaFur);
        bootCuff.rotation.x = Math.PI / 2;
        bootCuff.position.y = -0.28;
        pivot.add(bootCuff);

        const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.21, 0.32, 14), matGlossLeather);
        bootShaft.position.y = -0.39;
        bootShaft.castShadow = true;
        pivot.add(bootShaft);

        const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.21, 0.54), matGlossLeather);
        bootSole.position.set(0, -0.47, 0.1);
        bootSole.castShadow = true;
        pivot.add(bootSole);

        squashGroup.add(pivot);
        return pivot;
    }
    const leftLeg = createLeg(-1);
    const rightLeg = createLeg(1);

    // Optional external 3D Santa model (assets/santa_model/3dRipper/model.fbx)
    const externalModelGroup = new THREE.Group();
    externalModelGroup.visible = false;
    bodyGroup.add(externalModelGroup);

    const proceduralParts = [torso, hem, frontPlacket, belt, buckleOuter, buckleInner, headGroup];

    let usingExternalModel = false;
    let externalMat = null;
    let extBones = null;

    function convertMeshToSkinned(mesh) {
        // Clone and bake upright & scaled transform into geometry
        const geo = mesh.geometry.clone();
        geo.applyMatrix4(mesh.matrixWorld);

        // Identify any material index belonging to the snow disc
        const snowMatIndices = new Set();
        if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m, idx) => {
                if (m && /snow|ground|plane|floor/i.test(m.name || '')) {
                    snowMatIndices.add(idx);
                }
            });
        }

        // Convert to non-indexed temporarily if needed or filter index cleanly
        const pos = geo.attributes.position;
        geo.computeBoundingBox();
        const rawBox = geo.boundingBox;
        const rawMinY = rawBox.min.y;
        const rawH = Math.max(rawBox.max.y - rawBox.min.y, 0.001);

        const vA = new THREE.Vector3();
        const vB = new THREE.Vector3();
        const vC = new THREE.Vector3();
        const e1 = new THREE.Vector3();
        const e2 = new THREE.Vector3();
        const norm = new THREE.Vector3();

        const isSnowDiscTriangle = (a, b, c) => {
            vA.fromBufferAttribute(pos, a);
            vB.fromBufferAttribute(pos, b);
            vC.fromBufferAttribute(pos, c);
            const avgNy = (((vA.y + vB.y + vC.y) / 3) - rawMinY) / rawH;
            if (avgNy > 0.10) return false;

            e1.subVectors(vB, vA);
            e2.subVectors(vC, vA);
            const maxEdge = Math.max(e1.length(), e2.length(), vB.distanceTo(vC));
            norm.crossVectors(e1, e2).normalize();
            // Large flat horizontal triangles at the very bottom belong to the snow disc
            if (Math.abs(norm.y) > 0.88 && maxEdge > 0.10) return true;
            return false;
        };

        if (geo.index) {
            const idx = geo.index.array;
            const groups = (geo.groups && geo.groups.length > 0)
                ? geo.groups
                : [{ start: 0, count: idx.length, materialIndex: 0 }];

            const kept = [];
            for (const g of groups) {
                if (snowMatIndices.has(g.materialIndex)) continue;
                const end = Math.min(idx.length, g.start + g.count);
                for (let i = g.start; i < end; i += 3) {
                    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
                    if (isSnowDiscTriangle(a, b, c)) continue;
                    kept.push(a, b, c);
                }
            }
            geo.clearGroups();
            geo.setIndex(kept);
        } else {
            const groups = (geo.groups && geo.groups.length > 0)
                ? geo.groups
                : [{ start: 0, count: pos.count, materialIndex: 0 }];
            for (const g of groups) {
                const isSnowGroup = snowMatIndices.has(g.materialIndex);
                const end = Math.min(pos.count, g.start + g.count);
                for (let i = g.start; i < end; i += 3) {
                    if (isSnowGroup || isSnowDiscTriangle(i, i + 1, i + 2)) {
                        pos.setXYZ(i, 0, rawMinY, 0);
                        pos.setXYZ(i + 1, 0, rawMinY, 0);
                        pos.setXYZ(i + 2, 0, rawMinY, 0);
                    }
                }
            }
            pos.needsUpdate = true;
            geo.clearGroups();
        }

        // Recompute tight bounding box from Santa's kept triangles ONLY
        const cleanBox = new THREE.Box3();
        if (geo.index) {
            const arr = geo.index.array;
            for (let i = 0; i < arr.length; i++) {
                vA.fromBufferAttribute(pos, arr[i]);
                cleanBox.expandByPoint(vA);
            }
        } else {
            cleanBox.setFromBufferAttribute(pos);
        }

        const min = cleanBox.min;
        const size = new THREE.Vector3();
        cleanBox.getSize(size);
        const cx = (cleanBox.min.x + cleanBox.max.x) * 0.5;
        const cz = (cleanBox.min.z + cleanBox.max.z) * 0.5;
        const h = Math.max(size.y, 0.001);
        const w = Math.max(size.x, 0.001);

        // Re-center Santa cleanly so boots rest at y = -1.06 (ground y = 0 in root)
        const offsetX = -cx;
        const offsetY = -min.y - 1.06;
        const offsetZ = -cz;
        geo.translate(offsetX, offsetY, offsetZ);

        const count = pos.count;
        const skinIndices = new Uint16Array(count * 4);
        const skinWeights = new Float32Array(count * 4);

        // 11-Bone Hierarchy:
        // 0: pelvis, 1: spine, 2: head
        // 3: leftThigh, 4: leftShin, 5: rightThigh, 6: rightShin
        // 7: leftUpperArm, 8: leftForearm, 9: rightUpperArm, 10: rightForearm
        const v = new THREE.Vector3();
        for (let i = 0; i < count; i++) {
            v.fromBufferAttribute(pos, i);
            const ny = (v.y - (-1.06)) / h;
            const nx = v.x / w;

            let b0 = 1, b1 = 0, w0 = 1, w1 = 0;
            if (ny < 0.19) {
                // Shin / Boots
                b0 = nx < 0 ? 4 : 6;
                const blend = THREE.MathUtils.clamp((0.19 - ny) / 0.05, 0, 1);
                b1 = nx < 0 ? 3 : 5;
                w0 = blend;
                w1 = 1 - blend;
            } else if (ny < 0.36) {
                // Thighs / Pants (below white coat hem)
                b0 = nx < 0 ? 3 : 5;
                const blend = THREE.MathUtils.clamp((0.36 - ny) / 0.07, 0, 1);
                b1 = 0; // Pelvis
                w0 = blend;
                w1 = 1 - blend;
            } else if (ny > 0.76) {
                // Head & Hat
                b0 = 2;
                const blend = THREE.MathUtils.clamp((ny - 0.76) / 0.06, 0, 1);
                b1 = 1; // Spine
                w0 = blend;
                w1 = 1 - blend;
            } else if (ny >= 0.44 && ny <= 0.76 && Math.abs(nx) > 0.36) {
                // Forearms & Hands
                b0 = nx < 0 ? 8 : 10;
                const blend = THREE.MathUtils.clamp((Math.abs(nx) - 0.36) / 0.06, 0, 1);
                b1 = nx < 0 ? 7 : 9;
                w0 = blend;
                w1 = 1 - blend;
            } else if (ny >= 0.44 && ny <= 0.76 && Math.abs(nx) > 0.21) {
                // Upper Arms & Shoulders
                b0 = nx < 0 ? 7 : 9;
                const blend = THREE.MathUtils.clamp((Math.abs(nx) - 0.21) / 0.08, 0, 1);
                b1 = 1; // Spine
                w0 = blend;
                w1 = 1 - blend;
            } else if (ny < 0.44) {
                // Lower torso / Pelvis
                b0 = 0;
                b1 = 1;
                w0 = 0.7;
                w1 = 0.3;
            }

            skinIndices[i * 4] = b0;
            skinIndices[i * 4 + 1] = b1;
            skinWeights[i * 4] = w0;
            skinWeights[i * 4 + 1] = w1;
        }

        geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
        geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

        const pelvisBone = new THREE.Bone();
        pelvisBone.position.set(0, -0.30, 0);

        const spineBone = new THREE.Bone();
        spineBone.position.set(0, 0.26, 0);
        pelvisBone.add(spineBone);

        const headBone = new THREE.Bone();
        headBone.position.set(0, 0.56, 0);
        spineBone.add(headBone);

        const lThighBone = new THREE.Bone();
        lThighBone.position.set(-0.14, -0.02, 0);
        const lShinBone = new THREE.Bone();
        lShinBone.position.set(0, -0.34, 0);
        lThighBone.add(lShinBone);

        const rThighBone = new THREE.Bone();
        rThighBone.position.set(0.14, -0.02, 0);
        const rShinBone = new THREE.Bone();
        rShinBone.position.set(0, -0.34, 0);
        rThighBone.add(rShinBone);

        const lUpperArmBone = new THREE.Bone();
        lUpperArmBone.position.set(-0.28, 0.34, 0);
        const lForearmBone = new THREE.Bone();
        lForearmBone.position.set(-0.20, -0.14, 0);
        lUpperArmBone.add(lForearmBone);

        const rUpperArmBone = new THREE.Bone();
        rUpperArmBone.position.set(0.28, 0.34, 0);
        const rForearmBone = new THREE.Bone();
        rForearmBone.position.set(0.20, -0.14, 0);
        rUpperArmBone.add(rForearmBone);

        pelvisBone.add(lThighBone, rThighBone);
        spineBone.add(lUpperArmBone, rUpperArmBone);

        const skinned = new THREE.SkinnedMesh(geo, externalMat);
        skinned.castShadow = true;
        skinned.receiveShadow = false;
        skinned.add(pelvisBone);
        const skeleton = new THREE.Skeleton([
            pelvisBone, spineBone, headBone,
            lThighBone, lShinBone, rThighBone, rShinBone,
            lUpperArmBone, lForearmBone, rUpperArmBone, rForearmBone
        ]);
        skinned.bind(skeleton);

        return {
            skinned,
            bones: {
                pelvis: pelvisBone,
                spine: spineBone,
                head: headBone,
                leftThigh: lThighBone,
                leftShin: lShinBone,
                rightThigh: rThighBone,
                rightShin: rShinBone,
                leftUpperArm: lUpperArmBone,
                leftForearm: lForearmBone,
                rightUpperArm: rUpperArmBone,
                rightForearm: rForearmBone
            }
        };
    }

    if (window.winterLoader) {
        window.winterLoader.registerTask('santa_model', 'Loading Santa', 30);
    }

    if (typeof THREE.FBXLoader === 'function') {
        const texLoader = new THREE.TextureLoader();
        const diffTex = texLoader.load('assets/santa_model/3dRipper/1_Santa_diff.jpeg');
        const specTex = texLoader.load('assets/santa_model/3dRipper/0_Santa_spec.jpeg');
        diffTex.encoding = THREE.sRGBEncoding;

        const loader = new THREE.FBXLoader();
        const onSantaLoaded = (fbx) => {
                const meshes = [];
                fbx.traverse((child) => {
                    if (child.isMesh) meshes.push(child);
                });

                externalMat = new THREE.MeshStandardMaterial({
                    map: diffTex,
                    roughnessMap: specTex,
                    roughness: 0.65,
                    metalness: 0.08,
                    side: THREE.DoubleSide,
                    skinning: true
                });

                // Only hide an explicit snow-base mesh if multiple meshes exist
                let keptCount = 0;
                meshes.forEach((child) => {
                    const matName = Array.isArray(child.material)
                        ? child.material.map(m => m?.name || '').join(' ')
                        : (child.material?.name || '');
                    if (meshes.length > 1 && (/snow|ground|plane|floor/i.test(child.name) || /snow/i.test(matName))) {
                        child.visible = false;
                        return;
                    }
                    keptCount++;
                });
                if (keptCount === 0 && meshes.length > 0) {
                    meshes.forEach(c => { c.visible = true; });
                }

                // Flip upright (180 deg around Z fixes upside-down Y while keeping forward orientation)
                const uprightWrapper = new THREE.Group();
                fbx.rotation.z = Math.PI;
                fbx.rotation.y = Math.PI;
                uprightWrapper.add(fbx);
                uprightWrapper.updateMatrixWorld(true);

                // Normalize scale & center using upright world bounds
                const box = new THREE.Box3();
                meshes.forEach((m) => { if (m.visible) box.expandByObject(m); });
                const size = new THREE.Vector3();
                box.getSize(size);
                const height = Math.max(size.y, 0.001);
                const targetHeight = 2.15;
                const scaleVal = targetHeight / height;
                uprightWrapper.scale.setScalar(scaleVal);
                uprightWrapper.updateMatrixWorld(true);

                // Convert visible meshes into rigged SkinnedMeshes for leg/hand running animations
                extBones = [];
                meshes.forEach((m) => {
                    if (!m.visible) return;
                    const res = convertMeshToSkinned(m);
                    externalModelGroup.add(res.skinned);
                    extBones.push(res.bones);
                });

                externalModelGroup.visible = true;
                usingExternalModel = true;

                proceduralParts.forEach(p => { p.visible = false; });
                leftArm.visible = false;
                rightArm.visible = false;
                leftLeg.visible = false;
                rightLeg.visible = false;
        };

        if (window.winterLoader) {
            window.winterLoader.loadAssetWithRetry({
                key: 'santa_model',
                url: 'assets/santa_model/3dRipper/model.fbx',
                loader,
                estimatedBytes: 1830768,
                allowFallback: true,
                onSuccess: onSantaLoaded,
                onFallback: (err) => console.warn('Using procedural Santa fallback:', err)
            });
        } else {
            loader.load('assets/santa_model/3dRipper/model.fbx', onSantaLoaded);
        }
    } else if (window.winterLoader) {
        window.winterLoader.completeTask('santa_model');
    }

    // Smooth Damped Animation State Machine (IDLE -> RUN -> JUMP -> FALL -> LAND -> RUN, SLIDE, GAMEOVER)
    const animPose = {
        bodyY: 1.06,
        bodyPitch: 0,
        bodyRoll: 0,
        bodyYaw: 0,
        spinePitch: 0,
        spineYaw: 0,
        headPitch: 0,
        headYaw: 0,
        lThighX: 0,
        lShinX: 0,
        rThighX: 0,
        rShinX: 0,
        lArmX: 0,
        lArmZ: 0,
        lElbowX: 0,
        rArmX: 0,
        rArmZ: 0,
        rElbowX: 0
    };
    let landTimer = 0;
    let prevJumping = false;

    function damp(cur, target, lambda, dt) {
        return THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * dt));
    }

    function updateAnimation({ mode, dt, time, runCycle, lateralVel, isJumping, jumpVel, isSliding, celebrateTimer }) {
        // Detect landing transition
        if (prevJumping && !isJumping) {
            landTimer = 0.16;
        }
        prevJumping = isJumping;
        if (landTimer > 0) landTimer = Math.max(0, landTimer - dt);

        // Determine canonical animation state
        let animState = 'IDLE';
        if (mode === 'GAMEOVER') animState = 'GAMEOVER';
        else if (mode === 'PLAYING') {
            if (isSliding) animState = 'SLIDE';
            else if (isJumping) animState = jumpVel > 0 ? 'JUMP' : 'FALL';
            else if (landTimer > 0) animState = 'LAND';
            else animState = 'RUN';
        }

        // Compute target pose per state
        const t = {
            bodyY: 1.06, bodyPitch: 0, bodyRoll: 0, bodyYaw: 0,
            spinePitch: 0, spineYaw: 0, headPitch: 0, headYaw: 0,
            lThighX: 0, lShinX: 0, rThighX: 0, rShinX: 0,
            lArmX: 0, lArmZ: 0, lElbowX: 0, rArmX: 0, rArmZ: 0, rElbowX: 0
        };

        const stepSin = Math.sin(runCycle);
        const stepCos = Math.cos(runCycle);

        if (animState === 'IDLE') {
            const breathe = Math.sin(time * 2.1);
            t.bodyY = 1.06 + breathe * 0.025;
            t.spinePitch = breathe * 0.025;
            t.headYaw = Math.sin(time * 0.9) * 0.14;
            t.headPitch = Math.sin(time * 1.4) * 0.04;
            t.lArmX = breathe * 0.04;
            t.rArmX = -breathe * 0.04;
            t.lElbowX = -0.18;
            t.rElbowX = -0.18;
        } else if (animState === 'RUN') {
            // Double-frequency vertical bounce + coordinated human stride with knee bend
            t.bodyY = 1.06 + Math.abs(stepSin) * 0.095;
            t.bodyPitch = 0.12;
            t.spinePitch = 0.06;
            t.spineYaw = -stepSin * 0.11; // Counter-rotation of shoulders vs hips
            t.headPitch = -0.08;
            t.bodyRoll = THREE.MathUtils.clamp(-lateralVel * 0.032, -0.34, 0.34);
            t.bodyYaw = THREE.MathUtils.clamp(-lateralVel * 0.022, -0.26, 0.26);

            // Alternating thighs + trailing knee bend on swing recovery
            t.lThighX = stepSin * 0.44;
            t.rThighX = -stepSin * 0.44;
            t.lShinX = Math.max(0, -stepCos) * 0.52 + 0.08;
            t.rShinX = Math.max(0, stepCos) * 0.52 + 0.08;

            // Opposite arm swing with natural bent elbows
            const celebrateLift = celebrateTimer > 0 ? Math.sin((celebrateTimer / 0.35) * Math.PI) * -0.55 : 0;
            t.lArmX = -stepSin * 0.36 + celebrateLift;
            t.rArmX = stepSin * 0.36 + celebrateLift;
            t.lElbowX = -0.48 - Math.max(0, -stepSin) * 0.25;
            t.rElbowX = -0.48 - Math.max(0, stepSin) * 0.25;
        } else if (animState === 'JUMP') {
            t.bodyY = 1.12;
            t.bodyPitch = -0.16;
            t.headPitch = -0.12;
            t.bodyRoll = THREE.MathUtils.clamp(-lateralVel * 0.028, -0.28, 0.28);
            t.lThighX = 0.48;
            t.lShinX = 0.62;
            t.rThighX = -0.28;
            t.rShinX = 0.42;
            t.lArmX = -0.95;
            t.rArmX = -0.95;
            t.lElbowX = -0.45;
            t.rElbowX = -0.45;
        } else if (animState === 'FALL') {
            t.bodyY = 1.08;
            t.bodyPitch = 0.08;
            t.headPitch = 0.1;
            t.bodyRoll = THREE.MathUtils.clamp(-lateralVel * 0.028, -0.28, 0.28);
            t.lThighX = 0.24;
            t.lShinX = 0.35;
            t.rThighX = -0.12;
            t.rShinX = 0.25;
            t.lArmX = -0.55;
            t.rArmX = -0.55;
            t.lArmZ = -0.18;
            t.rArmZ = 0.18;
            t.lElbowX = -0.35;
            t.rElbowX = -0.35;
        } else if (animState === 'LAND') {
            t.bodyY = 0.88;
            t.bodyPitch = 0.24;
            t.lThighX = 0.38;
            t.lShinX = 0.65;
            t.rThighX = 0.38;
            t.rShinX = 0.65;
            t.lArmX = 0.25;
            t.rArmX = 0.25;
            t.lElbowX = -0.55;
            t.rElbowX = -0.55;
        } else if (animState === 'SLIDE') {
            t.bodyY = 0.64;
            t.bodyPitch = -0.58; // Low backward-leaning baseball/runner slide
            t.headPitch = 0.35;  // Keep eyes looking forward
            t.lThighX = 0.85;
            t.lShinX = 0.55;
            t.rThighX = 0.65;
            t.rShinX = 0.85;
            t.lArmX = -0.45;
            t.rArmX = -0.45;
            t.lArmZ = -0.25;
            t.rArmZ = 0.25;
            t.lElbowX = -0.5;
            t.rElbowX = -0.5;
        } else if (animState === 'GAMEOVER') {
            t.bodyY = 0.96;
            t.bodyPitch = -0.42;
            t.headPitch = -0.2;
            t.lThighX = 0.25;
            t.rThighX = -0.25;
            t.lArmX = -1.35;
            t.rArmX = -1.35;
            t.lArmZ = -0.28;
            t.rArmZ = 0.28;
        }

        // Smooth frame-rate independent blending
        const blendRate = animState === 'LAND' || animState === 'SLIDE' ? 20 : 15;
        for (const k of Object.keys(animPose)) {
            animPose[k] = damp(animPose[k], t[k], blendRate, dt);
        }

        bodyGroup.position.y = animPose.bodyY;
        bodyGroup.rotation.set(animPose.bodyPitch, animPose.bodyYaw, animPose.bodyRoll);

        if (extBones && extBones.length > 0) {
            for (let i = 0; i < extBones.length; i++) {
                const b = extBones[i];
                b.spine.rotation.set(animPose.spinePitch, animPose.spineYaw, 0);
                b.head.rotation.set(animPose.headPitch, animPose.headYaw, 0);
                b.leftThigh.rotation.x = animPose.lThighX;
                b.leftShin.rotation.x = animPose.lShinX;
                b.rightThigh.rotation.x = animPose.rThighX;
                b.rightShin.rotation.x = animPose.rShinX;
                b.leftUpperArm.rotation.set(animPose.lArmX, 0, animPose.lArmZ);
                b.leftForearm.rotation.x = animPose.lElbowX;
                b.rightUpperArm.rotation.set(animPose.rArmX, 0, animPose.rArmZ);
                b.rightForearm.rotation.x = animPose.rElbowX;
            }
        } else {
            headGroup.rotation.set(animPose.headPitch, animPose.headYaw, 0);
            leftLeg.rotation.x = animPose.lThighX;
            rightLeg.rotation.x = animPose.rThighX;
            leftArm.rotation.set(animPose.lArmX, 0, animPose.lArmZ);
            rightArm.rotation.set(animPose.rArmX, 0, animPose.rArmZ);
        }
    }

    function setCostume(costumeId) {
        const tints = {
            classic: 0xffffff,
            frost_blue: 0x38bdf8,
            emerald_elf: 0x10b981,
            royal_gold: 0xf59e0b
        };
        const hex = tints[costumeId] || 0xffffff;
        matVelvetCoat.color.setHex(hex);
        if (externalMat) {
            externalMat.color.setHex(hex);
        }
    }

    return {
        root,
        squashGroup,
        bodyGroup,
        headGroup,
        hatTipPivot,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        externalModelGroup,
        isUsingExternalModel: () => usingExternalModel,
        updateAnimation,
        setCostume
    };
}
