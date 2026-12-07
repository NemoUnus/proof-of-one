// SPDX-License-Identifier: GPL-3.0
/*
    Copyright 2021 0KIMS association.

    This file is generated with [snarkJS](https://github.com/iden3/snarkjs).

    snarkJS is a free software: you can redistribute it and/or modify it
    under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    snarkJS is distributed in the hope that it will be useful, but WITHOUT
    ANY WARRANTY; without even the implied warranty of MERCHANTABILITY
    or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public
    License for more details.

    You should have received a copy of the GNU General Public License
    along with snarkJS. If not, see <https://www.gnu.org/licenses/>.
*/

pragma solidity >=0.7.0 <0.9.0;

contract RecoveryVerifier {
    // Scalar field size
    uint256 constant r    = 21888242871839275222246405745257275088548364400416034343698204186575808495617;
    // Base field size
    uint256 constant q   = 21888242871839275222246405745257275088696311157297823662689037894645226208583;

    // Verification Key data
    uint256 constant alphax  = 21386259549386859607881468264285865141270616267897572714272256752008559442955;
    uint256 constant alphay  = 17373878614164794984758199126083877042406069192787714166822252008795979071759;
    uint256 constant betax1  = 12135623250544630100344031252672106814639115023004139833877479869001476611820;
    uint256 constant betax2  = 7893089625431850245619311885462702927430344958820873565103096457196395019066;
    uint256 constant betay1  = 1384059254077045030133214217550590751970751015463633362469588858313453883531;
    uint256 constant betay2  = 16211033362234420055502879773555909869300235181765503814362201257271551369778;
    uint256 constant gammax1 = 11559732032986387107991004021392285783925812861821192530917403151452391805634;
    uint256 constant gammax2 = 10857046999023057135944570762232829481370756359578518086990519993285655852781;
    uint256 constant gammay1 = 4082367875863433681332203403145435568316851327593401208105741076214120093531;
    uint256 constant gammay2 = 8495653923123431417604973247489272438418190587263600148770280649306958101930;
    uint256 constant deltax1 = 17641233401766085909366017971995869345202720827193386644869435358578518314667;
    uint256 constant deltax2 = 16249402463394237271702534898362321295003543683297909453547097940004979055555;
    uint256 constant deltay1 = 1615285677451411014923212988781230162430043615324883504157685936175356501179;
    uint256 constant deltay2 = 19876717769976072036033880305197046445223591656012922255724410502336689617060;

    
    uint256 constant IC0x = 10057812241659698086686825833410592624316548398653715044332812759251698542135;
    uint256 constant IC0y = 14111518090194797559890466823476102459638391637125956279439688784621521512300;
    
    uint256 constant IC1x = 10566784730215432300863533248489550250222939675614065124697691157694715075869;
    uint256 constant IC1y = 15248790843373991112279467373670138229012361293722067970732077966216659597897;
    
    uint256 constant IC2x = 15450498001504550782285797502033063628291996484814215008154659318503501614347;
    uint256 constant IC2y = 16589156004809492249839872590008434315336188810460588117511911456639352541381;
    
    uint256 constant IC3x = 2002088341933639933774437854884190776663361019813263267780874384808188330426;
    uint256 constant IC3y = 12790231536152993787087607988128434828630165170671778339183408446541828681603;
    
    uint256 constant IC4x = 1094561349332921445154005129119777176046986690701836007541812173026414309721;
    uint256 constant IC4y = 8591007830908070018336119663984061560099783326572828897355230860402995587805;
    
    uint256 constant IC5x = 9049425351629609059682179746812771492212776097181099375738431526603488532517;
    uint256 constant IC5y = 21124168177043968253697062960315920931392513728470857699021409882789164896717;
    
    uint256 constant IC6x = 5726988418825821214903955298731792913779869276086611794725231310292537950149;
    uint256 constant IC6y = 5392301417963530080463811319290465058369331358072650442431201824590382821707;
    
    uint256 constant IC7x = 6530898165129526243814750303997226588349237000017367315529257098638087246317;
    uint256 constant IC7y = 598766248349575757028054980751036320284355274938014860317555075033192105301;
    
    uint256 constant IC8x = 15643354439786837332275494913015759864425738997842753773422278976220464938705;
    uint256 constant IC8y = 8842409785670785555093223476025524129151734201482646411818831053240957115778;
    
    uint256 constant IC9x = 12878598599969255285941717122769268890333755195169756793296192290094484813035;
    uint256 constant IC9y = 9290533173745985714404892475856522703465740566817509362434582266673286001894;
    
    uint256 constant IC10x = 15169547411721550616112361236024207912888726103089928653455022704429094727555;
    uint256 constant IC10y = 3241389426747689905651778914903289649000077857580979810768413888850613165403;
    
    uint256 constant IC11x = 8943022938167653946519130498341846301842872701229647822596244180542239864214;
    uint256 constant IC11y = 15110098663691583066948189015026130036675177034463297264901571471855433180590;
    
    uint256 constant IC12x = 2854789480883571924361214145104866138036963873265781339072455051214159801788;
    uint256 constant IC12y = 6177087130375614952217212866720650154775435653951867169413538760004036269411;
    
    uint256 constant IC13x = 8466912028461421830456381789927310414143529900902193913381372655971242297858;
    uint256 constant IC13y = 5468054948031165445916782449638399141056674176723980989369077356790895042761;
    
    uint256 constant IC14x = 5031659261471542939991813853557428934021505490363582048200527036262652217730;
    uint256 constant IC14y = 14376336644308450976433665843362299183913961633367357012412882918965599117637;
    
    uint256 constant IC15x = 19644487542332424895479671118335424707672849016654650468935138764915795291275;
    uint256 constant IC15y = 5128519074867702422395364181510443497772262468955043153051326227053686929305;
    
    uint256 constant IC16x = 11738660399850704138454651928346717130457501241460474067828230247167912811998;
    uint256 constant IC16y = 1659994749258178216268735061782330927599815487587900103961086813197775599429;
    
    uint256 constant IC17x = 13794939747934860294076353947640765036544707639524345255982224508018033621362;
    uint256 constant IC17y = 7991055312149046804068396152153534241694921749871371247053254952272323316400;
    
    uint256 constant IC18x = 4413143676590483536249474224898151962983620510147616223266749565351335089817;
    uint256 constant IC18y = 17010810897541730218072951198875229681706778507919656479387525030070858427572;
    
    uint256 constant IC19x = 3064642007730707446873272195510416546966354897591982558360492290088743737139;
    uint256 constant IC19y = 7849550770389068595337493527056517796892433197285569871690663193513723647766;
    
    uint256 constant IC20x = 2003185058471358269851329712017023587570789736658071562729820714008589765742;
    uint256 constant IC20y = 2749737859428106398851638812059336728685940186482072120366303347953267824999;
    
    uint256 constant IC21x = 2842168453156938700849283641874663759497354418866742563316161551501165007995;
    uint256 constant IC21y = 10821775499905102912645025359904512595615095063323279317222104926479017692680;
    
    uint256 constant IC22x = 1562267301277301315117818198189453252157781705289671144426712040171119580386;
    uint256 constant IC22y = 15932291981018888291051041685002414560529767828394064525141661188211388464096;
    
    uint256 constant IC23x = 5260596599972627316130184411896420958657607087201186791365008582258110859784;
    uint256 constant IC23y = 5885358179698541338771616406701187605722072024707130735046647351506843789618;
    
    uint256 constant IC24x = 14333209260553287181028781528697839074194755428704112827095279041701713287052;
    uint256 constant IC24y = 18220551703185112710625556316298311825273283762274698508378572357982708685912;
    
    uint256 constant IC25x = 20476123991028288087606547655994766914119063443118272385488165892340584994313;
    uint256 constant IC25y = 13436128160571641950662028186703140526790232042624352731815467311624502715634;
    
    uint256 constant IC26x = 19788440067574133617482973016991856045132156752171190942779393627597030583323;
    uint256 constant IC26y = 14044270836400870982155254315370712384636443522195302606074980266483347012690;
    
    uint256 constant IC27x = 17668828779001166734503325693321062109695832211662731884883033185451776119648;
    uint256 constant IC27y = 1019800145105320266571076392753919741644375310762421475301323554910768410556;
    
    uint256 constant IC28x = 16204588504530872816410950294221382553187130019208823725289959457214744147989;
    uint256 constant IC28y = 18468503392971253938480036762709860883719048966370991384135053081307802072117;
    
    uint256 constant IC29x = 17146586904414707348352664135363342396862310846646014969198280751370935879630;
    uint256 constant IC29y = 15080886672742263031069086353495865675614511163921790022064420280634673385687;
    
    uint256 constant IC30x = 12278457149287755142274062636166402975103347652443034099160307353494605937878;
    uint256 constant IC30y = 3549605994685206983141102721133042638899701551199400655114323190720313267234;
    
    uint256 constant IC31x = 9055582009271285231220909593870757773432311383323138288254850382728544083886;
    uint256 constant IC31y = 14400794268068647467650965497266202581104631653225391954941541181400326199913;
    
    uint256 constant IC32x = 19093502621451481716804416278514468418826471310206408208570812268995742011868;
    uint256 constant IC32y = 14605780863854919485150471188991503970922567881725299472196542593469353286399;
    
    uint256 constant IC33x = 21588206563452711311358783449937394935849418380836241232767853888916382648973;
    uint256 constant IC33y = 7748054007688225427448640399927847040615352144453951424052333283332374193869;
    
    uint256 constant IC34x = 1579789947223544373187085980684365641615705009611144038996251227500160400530;
    uint256 constant IC34y = 20944259040895564811049595966191800012083408037134115616194723541229561193453;
    
    uint256 constant IC35x = 13366447308477881308724038521388657699264730340348172271880957787417466883803;
    uint256 constant IC35y = 10780055505299392081552871525417169543512629674504062056132369744622214346815;
    
    uint256 constant IC36x = 18752680751997246670264109313197732522348094834167157901903589612013543567524;
    uint256 constant IC36y = 5475033937308138225197009742290371298062214005526944748640688059419131239451;
    
    uint256 constant IC37x = 9553508589510829739289038200408807094002821610456813027402024523236050496055;
    uint256 constant IC37y = 21707288893634367613484895126362457348803429234661654578153592043746555874422;
    
    uint256 constant IC38x = 14774361397549538781663801189287140140061599172075132922091082462160829012533;
    uint256 constant IC38y = 2675308691598008295829317340842159269557002673339537429313484721018177640275;
    
    uint256 constant IC39x = 20729309121578255935491821174124375109512802395721714741816112457059574891678;
    uint256 constant IC39y = 19927285567821912250515408794411652295027408407900595560698001454847119625953;
    
    uint256 constant IC40x = 1652027492202809384815321199866903354482411496926113042650193413517754423395;
    uint256 constant IC40y = 6845316618553191452116264138017904024211548519443748602260437844441592585281;
    
    uint256 constant IC41x = 20214729392951392218992327677789288814652459718681581322721065504954700007757;
    uint256 constant IC41y = 9403500132078489532909941220014260368050741894527473231550062765870413325003;
    
    uint256 constant IC42x = 21120621492243155539749535128164377397514983839967551298344995829726788440603;
    uint256 constant IC42y = 13591562590106558349885466631767925334883385624664063627963199735841219441305;
    
    uint256 constant IC43x = 16492743490824601575578868082430974608452025994708508591254367111188644429399;
    uint256 constant IC43y = 11157376291959645988744952388573026294783936846187167768824582745606665287537;
    
    uint256 constant IC44x = 10331622296658431205705675933222163574512050744381780463947792954161498087298;
    uint256 constant IC44y = 6167931960057680160195247353587626208936936137335052891769103725881729827133;
    
 
    // Memory data
    uint16 constant pVk = 0;
    uint16 constant pPairing = 128;

    uint16 constant pLastMem = 896;

    function verifyProof(uint[2] calldata _pA, uint[2][2] calldata _pB, uint[2] calldata _pC, uint[44] calldata _pubSignals) public view returns (bool) {
        assembly {
            function checkField(v) {
                if iszero(lt(v, r)) {
                    mstore(0, 0)
                    return(0, 0x20)
                }
            }
            
            // G1 function to multiply a G1 value(x,y) to value in an address
            function g1_mulAccC(pR, x, y, s) {
                let success
                let mIn := mload(0x40)
                mstore(mIn, x)
                mstore(add(mIn, 32), y)
                mstore(add(mIn, 64), s)

                success := staticcall(sub(gas(), 2000), 7, mIn, 96, mIn, 64)

                if iszero(success) {
                    mstore(0, 0)
                    return(0, 0x20)
                }

                mstore(add(mIn, 64), mload(pR))
                mstore(add(mIn, 96), mload(add(pR, 32)))

                success := staticcall(sub(gas(), 2000), 6, mIn, 128, pR, 64)

                if iszero(success) {
                    mstore(0, 0)
                    return(0, 0x20)
                }
            }

            function checkPairing(pA, pB, pC, pubSignals, pMem) -> isOk {
                let _pPairing := add(pMem, pPairing)
                let _pVk := add(pMem, pVk)

                mstore(_pVk, IC0x)
                mstore(add(_pVk, 32), IC0y)

                // Compute the linear combination vk_x
                
                g1_mulAccC(_pVk, IC1x, IC1y, calldataload(add(pubSignals, 0)))
                
                g1_mulAccC(_pVk, IC2x, IC2y, calldataload(add(pubSignals, 32)))
                
                g1_mulAccC(_pVk, IC3x, IC3y, calldataload(add(pubSignals, 64)))
                
                g1_mulAccC(_pVk, IC4x, IC4y, calldataload(add(pubSignals, 96)))
                
                g1_mulAccC(_pVk, IC5x, IC5y, calldataload(add(pubSignals, 128)))
                
                g1_mulAccC(_pVk, IC6x, IC6y, calldataload(add(pubSignals, 160)))
                
                g1_mulAccC(_pVk, IC7x, IC7y, calldataload(add(pubSignals, 192)))
                
                g1_mulAccC(_pVk, IC8x, IC8y, calldataload(add(pubSignals, 224)))
                
                g1_mulAccC(_pVk, IC9x, IC9y, calldataload(add(pubSignals, 256)))
                
                g1_mulAccC(_pVk, IC10x, IC10y, calldataload(add(pubSignals, 288)))
                
                g1_mulAccC(_pVk, IC11x, IC11y, calldataload(add(pubSignals, 320)))
                
                g1_mulAccC(_pVk, IC12x, IC12y, calldataload(add(pubSignals, 352)))
                
                g1_mulAccC(_pVk, IC13x, IC13y, calldataload(add(pubSignals, 384)))
                
                g1_mulAccC(_pVk, IC14x, IC14y, calldataload(add(pubSignals, 416)))
                
                g1_mulAccC(_pVk, IC15x, IC15y, calldataload(add(pubSignals, 448)))
                
                g1_mulAccC(_pVk, IC16x, IC16y, calldataload(add(pubSignals, 480)))
                
                g1_mulAccC(_pVk, IC17x, IC17y, calldataload(add(pubSignals, 512)))
                
                g1_mulAccC(_pVk, IC18x, IC18y, calldataload(add(pubSignals, 544)))
                
                g1_mulAccC(_pVk, IC19x, IC19y, calldataload(add(pubSignals, 576)))
                
                g1_mulAccC(_pVk, IC20x, IC20y, calldataload(add(pubSignals, 608)))
                
                g1_mulAccC(_pVk, IC21x, IC21y, calldataload(add(pubSignals, 640)))
                
                g1_mulAccC(_pVk, IC22x, IC22y, calldataload(add(pubSignals, 672)))
                
                g1_mulAccC(_pVk, IC23x, IC23y, calldataload(add(pubSignals, 704)))
                
                g1_mulAccC(_pVk, IC24x, IC24y, calldataload(add(pubSignals, 736)))
                
                g1_mulAccC(_pVk, IC25x, IC25y, calldataload(add(pubSignals, 768)))
                
                g1_mulAccC(_pVk, IC26x, IC26y, calldataload(add(pubSignals, 800)))
                
                g1_mulAccC(_pVk, IC27x, IC27y, calldataload(add(pubSignals, 832)))
                
                g1_mulAccC(_pVk, IC28x, IC28y, calldataload(add(pubSignals, 864)))
                
                g1_mulAccC(_pVk, IC29x, IC29y, calldataload(add(pubSignals, 896)))
                
                g1_mulAccC(_pVk, IC30x, IC30y, calldataload(add(pubSignals, 928)))
                
                g1_mulAccC(_pVk, IC31x, IC31y, calldataload(add(pubSignals, 960)))
                
                g1_mulAccC(_pVk, IC32x, IC32y, calldataload(add(pubSignals, 992)))
                
                g1_mulAccC(_pVk, IC33x, IC33y, calldataload(add(pubSignals, 1024)))
                
                g1_mulAccC(_pVk, IC34x, IC34y, calldataload(add(pubSignals, 1056)))
                
                g1_mulAccC(_pVk, IC35x, IC35y, calldataload(add(pubSignals, 1088)))
                
                g1_mulAccC(_pVk, IC36x, IC36y, calldataload(add(pubSignals, 1120)))
                
                g1_mulAccC(_pVk, IC37x, IC37y, calldataload(add(pubSignals, 1152)))
                
                g1_mulAccC(_pVk, IC38x, IC38y, calldataload(add(pubSignals, 1184)))
                
                g1_mulAccC(_pVk, IC39x, IC39y, calldataload(add(pubSignals, 1216)))
                
                g1_mulAccC(_pVk, IC40x, IC40y, calldataload(add(pubSignals, 1248)))
                
                g1_mulAccC(_pVk, IC41x, IC41y, calldataload(add(pubSignals, 1280)))
                
                g1_mulAccC(_pVk, IC42x, IC42y, calldataload(add(pubSignals, 1312)))
                
                g1_mulAccC(_pVk, IC43x, IC43y, calldataload(add(pubSignals, 1344)))
                
                g1_mulAccC(_pVk, IC44x, IC44y, calldataload(add(pubSignals, 1376)))
                

                // -A
                mstore(_pPairing, calldataload(pA))
                mstore(add(_pPairing, 32), mod(sub(q, calldataload(add(pA, 32))), q))

                // B
                mstore(add(_pPairing, 64), calldataload(pB))
                mstore(add(_pPairing, 96), calldataload(add(pB, 32)))
                mstore(add(_pPairing, 128), calldataload(add(pB, 64)))
                mstore(add(_pPairing, 160), calldataload(add(pB, 96)))

                // alpha1
                mstore(add(_pPairing, 192), alphax)
                mstore(add(_pPairing, 224), alphay)

                // beta2
                mstore(add(_pPairing, 256), betax1)
                mstore(add(_pPairing, 288), betax2)
                mstore(add(_pPairing, 320), betay1)
                mstore(add(_pPairing, 352), betay2)

                // vk_x
                mstore(add(_pPairing, 384), mload(add(pMem, pVk)))
                mstore(add(_pPairing, 416), mload(add(pMem, add(pVk, 32))))


                // gamma2
                mstore(add(_pPairing, 448), gammax1)
                mstore(add(_pPairing, 480), gammax2)
                mstore(add(_pPairing, 512), gammay1)
                mstore(add(_pPairing, 544), gammay2)

                // C
                mstore(add(_pPairing, 576), calldataload(pC))
                mstore(add(_pPairing, 608), calldataload(add(pC, 32)))

                // delta2
                mstore(add(_pPairing, 640), deltax1)
                mstore(add(_pPairing, 672), deltax2)
                mstore(add(_pPairing, 704), deltay1)
                mstore(add(_pPairing, 736), deltay2)


                let success := staticcall(sub(gas(), 2000), 8, _pPairing, 768, _pPairing, 0x20)

                isOk := and(success, mload(_pPairing))
            }

            let pMem := mload(0x40)
            mstore(0x40, add(pMem, pLastMem))

            // Validate that all evaluations ∈ F
            
            checkField(calldataload(add(_pubSignals, 0)))
            
            checkField(calldataload(add(_pubSignals, 32)))
            
            checkField(calldataload(add(_pubSignals, 64)))
            
            checkField(calldataload(add(_pubSignals, 96)))
            
            checkField(calldataload(add(_pubSignals, 128)))
            
            checkField(calldataload(add(_pubSignals, 160)))
            
            checkField(calldataload(add(_pubSignals, 192)))
            
            checkField(calldataload(add(_pubSignals, 224)))
            
            checkField(calldataload(add(_pubSignals, 256)))
            
            checkField(calldataload(add(_pubSignals, 288)))
            
            checkField(calldataload(add(_pubSignals, 320)))
            
            checkField(calldataload(add(_pubSignals, 352)))
            
            checkField(calldataload(add(_pubSignals, 384)))
            
            checkField(calldataload(add(_pubSignals, 416)))
            
            checkField(calldataload(add(_pubSignals, 448)))
            
            checkField(calldataload(add(_pubSignals, 480)))
            
            checkField(calldataload(add(_pubSignals, 512)))
            
            checkField(calldataload(add(_pubSignals, 544)))
            
            checkField(calldataload(add(_pubSignals, 576)))
            
            checkField(calldataload(add(_pubSignals, 608)))
            
            checkField(calldataload(add(_pubSignals, 640)))
            
            checkField(calldataload(add(_pubSignals, 672)))
            
            checkField(calldataload(add(_pubSignals, 704)))
            
            checkField(calldataload(add(_pubSignals, 736)))
            
            checkField(calldataload(add(_pubSignals, 768)))
            
            checkField(calldataload(add(_pubSignals, 800)))
            
            checkField(calldataload(add(_pubSignals, 832)))
            
            checkField(calldataload(add(_pubSignals, 864)))
            
            checkField(calldataload(add(_pubSignals, 896)))
            
            checkField(calldataload(add(_pubSignals, 928)))
            
            checkField(calldataload(add(_pubSignals, 960)))
            
            checkField(calldataload(add(_pubSignals, 992)))
            
            checkField(calldataload(add(_pubSignals, 1024)))
            
            checkField(calldataload(add(_pubSignals, 1056)))
            
            checkField(calldataload(add(_pubSignals, 1088)))
            
            checkField(calldataload(add(_pubSignals, 1120)))
            
            checkField(calldataload(add(_pubSignals, 1152)))
            
            checkField(calldataload(add(_pubSignals, 1184)))
            
            checkField(calldataload(add(_pubSignals, 1216)))
            
            checkField(calldataload(add(_pubSignals, 1248)))
            
            checkField(calldataload(add(_pubSignals, 1280)))
            
            checkField(calldataload(add(_pubSignals, 1312)))
            
            checkField(calldataload(add(_pubSignals, 1344)))
            
            checkField(calldataload(add(_pubSignals, 1376)))
            

            // Validate all evaluations
            let isValid := checkPairing(_pA, _pB, _pC, _pubSignals, pMem)

            mstore(0, isValid)
             return(0, 0x20)
         }
     }
 }
