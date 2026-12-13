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

        const v = new THREE.Vector3();
        for (let i = 0; i < count; i++) {
            v.fromBufferAttribute(pos, i);
            const ny = (v.y - (-1.06)) / h;
            const nx = v.x / w;

            let b0 = 0, b1 = 0, w0 = 1, w1 = 0;
            // Legs only below the white fur coat hem (ny < 0.36)
            if (ny < 0.36) {
                const legBone = nx < 0 ? 1 : 2;
                const blend = THREE.MathUtils.clamp((0.36 - ny) / 0.08, 0, 1);
                b0 = legBone;
                b1 = 0;
                w0 = blend;
                w1 = 1 - blend;
            } else if (ny >= 0.44 && ny <= 0.78 && Math.abs(nx) > 0.22) {
                const armBone = nx < 0 ? 3 : 4;
                const blend = THREE.MathUtils.clamp((Math.abs(nx) - 0.22) / 0.10, 0, 1);
                b0 = armBone;
                b1 = 0;
                w0 = blend;
                w1 = 1 - blend;
            }

            skinIndices[i * 4] = b0;
            skinIndices[i * 4 + 1] = b1;
            skinWeights[i * 4] = w0;
            skinWeights[i * 4 + 1] = w1;
        }

        geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
        geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

        const torsoBone = new THREE.Bone();
        torsoBone.position.set(0, 0, 0);

        const lLegBone = new THREE.Bone();
        lLegBone.position.set(-0.14, -0.32, 0);
        const rLegBone = new THREE.Bone();
        rLegBone.position.set(0.14, -0.32, 0);
        const lArmBone = new THREE.Bone();
        lArmBone.position.set(-0.32, 0.34, 0);
        const rArmBone = new THREE.Bone();
        rArmBone.position.set(0.32, 0.34, 0);

        torsoBone.add(lLegBone, rLegBone, lArmBone, rArmBone);

        const skinned = new THREE.SkinnedMesh(geo, externalMat);
        skinned.castShadow = true;
        skinned.receiveShadow = false;
        skinned.add(torsoBone);
        const skeleton = new THREE.Skeleton([torsoBone, lLegBone, rLegBone, lArmBone, rArmBone]);
        skinned.bind(skeleton);

        return {
            skinned,
            bones: {
                torso: torsoBone,
                leftLeg: lLegBone,
                rightLeg: rLegBone,
                leftArm: lArmBone,
                rightArm: rArmBone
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

    function setLimbPose(leftLegX, rightLegX, leftArmX, rightArmX) {
        if (extBones && extBones.length > 0) {
            for (let i = 0; i < extBones.length; i++) {
                const b = extBones[i];
                b.leftLeg.rotation.x = leftLegX;
                b.rightLeg.rotation.x = rightLegX;
                b.leftArm.rotation.x = leftArmX;
                b.rightArm.rotation.x = rightArmX;
            }
        } else {
            leftLeg.rotation.x = leftLegX;
            rightLeg.rotation.x = rightLegX;
            leftArm.rotation.x = leftArmX;
            rightArm.rotation.x = rightArmX;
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
        setLimbPose,
        setCostume
    };
}
