'use client';
import { useExperience } from '@/hooks/useExperience';
import { Button } from '@heroui/button';
import { Card, CardBody, CardHeader } from '@heroui/card';
import { Chip } from '@heroui/chip';
import { Divider } from '@heroui/divider';
import { Link } from '@heroui/link';
import { Spinner } from '@heroui/spinner';
import { findExperiencePhoto } from '@lodgeflow/database/experience-photos';
import Image from 'next/image';
import type { Experience } from '@/types';
import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  MapPin,
  Star,
  Users,
} from 'lucide-react';

export default function ExperienceDetailClient({
  initialExperience,
}: {
  initialExperience: Experience;
}) {
  const experienceId = initialExperience._id;
  const {
    data: experience,
    isLoading,
    error,
  } = useExperience(experienceId, {
    initialData: initialExperience,
  });

  if (isLoading) {
    return (
      <div className='flex flex-col justify-center items-center min-h-screen gap-4'>
        <Spinner label='Loading experience details...' size='lg' />
      </div>
    );
  }

  if (error) {
    return (
      <div className='flex justify-center items-center min-h-screen'>
        <div className='text-lg text-red-500'>
          Error: {error instanceof Error ? error.message : 'An error occurred'}
        </div>
      </div>
    );
  }

  if (!experience) {
    return (
      <div className='flex justify-center items-center min-h-screen'>
        <div className='text-lg'>Experience not found</div>
      </div>
    );
  }

  const gallery = experience.gallery?.filter((image): image is string =>
    Boolean(image)
  );

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'Easy':
        return 'success';
      case 'Moderate':
        return 'warning';
      case 'Challenging':
        return 'danger';
      default:
        return 'default';
    }
  };

  return (
    <div className='max-w-7xl mx-auto px-4 py-8 space-y-8'>
      {/* Header Section */}
      <div className='relative overflow-hidden rounded-2xl bg-content1'>
        <div className='relative aspect-[4/3] sm:aspect-[2/1]'>
          <Image
            alt={findExperiencePhoto(experience.image)?.alt ?? experience.name}
            className='object-cover'
            fill
            sizes='(min-width: 1280px) 1200px, 100vw'
            src={experience.image}
          />
          <div className='absolute inset-0 hidden bg-gradient-to-t from-black/85 via-transparent to-transparent sm:block' />
        </div>

        <div className='p-4 sm:absolute sm:inset-x-0 sm:bottom-0 sm:p-8 sm:text-white'>
          <div className='mb-4 flex flex-wrap items-center gap-3'>
            <Chip
              className='text-white'
              color={getDifficultyColor(experience.difficulty)}
              variant='solid'
            >
              {experience.difficulty}
            </Chip>
            <Chip color='primary' variant='solid'>
              {experience.category}
            </Chip>
            {experience.isPopular && (
              <Chip color='warning' startContent={<Star />} variant='solid'>
                Popular
              </Chip>
            )}
          </div>

          <h1 className='text-4xl font-bold mb-2'>{experience.name}</h1>

          <div className='flex flex-wrap items-center gap-x-6 gap-y-2 text-sm'>
            <div className='flex items-center gap-2'>
              <Clock className='w-4 h-4' />
              <span>{experience.duration}</span>
            </div>

            {experience.maxParticipants && (
              <div className='flex items-center gap-2'>
                <Users className='w-4 h-4' />
                <span>Max {experience.maxParticipants} participants</span>
              </div>
            )}

            {experience.location && (
              <div className='flex items-center gap-2'>
                <MapPin className='w-4 h-4' />
                <span>{experience.location}</span>
              </div>
            )}

            {experience.rating && (
              <div className='flex items-center gap-2'>
                <Star className='w-4 h-4 fill-current' />
                <span>
                  {experience.rating}/5 ({experience.reviewCount} reviews)
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className='grid grid-cols-1 lg:grid-cols-3 gap-8'>
        {/* Main Content */}
        <div className='lg:col-span-2 space-y-8'>
          {/* Description */}
          <Card>
            <CardHeader>
              <h2 className='text-2xl font-bold'>About This Experience</h2>
            </CardHeader>
            <CardBody className='space-y-4'>
              <p className='text-default-600'>{experience.description}</p>
              {experience.longDescription && (
                <p className='text-default-600'>{experience.longDescription}</p>
              )}
            </CardBody>
          </Card>

          {/* Highlights */}
          {experience.highlights && experience.highlights.length > 0 && (
            <Card>
              <CardHeader>
                <h3 className='text-xl font-bold'>Experience Highlights</h3>
              </CardHeader>
              <CardBody>
                <ul className='space-y-2'>
                  {experience.highlights.map((highlight, index) => (
                    <li key={index} className='flex items-start gap-3'>
                      <Check className='w-5 h-5 text-green-500 mt-0.5' />
                      <span className='text-default-600'>{highlight}</span>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          )}

          {/* What's Included */}
          <Card>
            <CardHeader>
              <h3 className='text-xl font-bold'>What's Included</h3>
            </CardHeader>
            <CardBody>
              <ul className='space-y-2'>
                {(experience.includes ?? []).map((item, index) => (
                  <li key={index} className='flex items-start gap-3'>
                    <Check className='w-5 h-5 text-green-500 mt-0.5' />
                    <span className='text-default-600'>{item}</span>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>

          {/* What to Bring */}
          {experience.whatToBring && experience.whatToBring.length > 0 && (
            <Card>
              <CardHeader>
                <h3 className='text-xl font-bold'>What to Bring</h3>
              </CardHeader>
              <CardBody>
                <ul className='space-y-2'>
                  {experience.whatToBring.map((item, index) => (
                    <li key={index} className='flex items-start gap-3'>
                      <div className='w-2 h-2 bg-default-400 rounded-full mt-2' />
                      <span className='text-default-600'>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          )}

          {/* Requirements */}
          {experience.requirements && experience.requirements.length > 0 && (
            <Card>
              <CardHeader>
                <h3 className='text-xl font-bold'>
                  Requirements & Prerequisites
                </h3>
              </CardHeader>
              <CardBody>
                <ul className='space-y-2'>
                  {experience.requirements.map((requirement, index) => (
                    <li key={index} className='flex items-start gap-3'>
                      <AlertCircle className='w-5 h-5 text-orange-500 mt-0.5' />
                      <span className='text-default-600'>{requirement}</span>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          )}

          {/* Gallery */}
          {gallery && gallery.length > 0 && (
            <Card>
              <CardHeader>
                <h3 className='text-xl font-bold'>Gallery</h3>
              </CardHeader>
              <CardBody>
                <div className='grid grid-cols-2 md:grid-cols-3 gap-4'>
                  {gallery.map((image, index) => (
                    <div
                      key={index}
                      className='relative h-32 rounded-lg overflow-hidden'
                    >
                      <Image
                        className='object-cover'
                        fill
                        sizes='(min-width: 1024px) 260px, (min-width: 768px) 33vw, 50vw'
                        src={image}
                        alt={
                          findExperiencePhoto(image)?.alt ??
                          `${experience.name} gallery ${index + 1}`
                        }
                      />
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className='space-y-6'>
          {/* Booking Card */}
          <Card className='sticky top-4'>
            <CardBody className='space-y-6'>
              <div className='text-center'>
                <div className='text-3xl font-bold text-primary mb-2'>
                  ${experience.price}
                </div>
                <div className='text-sm text-default-600'>per person</div>
              </div>

              <Divider />

              <div className='space-y-4'>
                <div className='flex items-center gap-3'>
                  <Clock className='w-5 h-5 text-default-400' />
                  <div>
                    <div className='font-medium'>Duration</div>
                    <div className='text-sm text-default-600'>
                      {experience.duration}
                    </div>
                  </div>
                </div>

                {experience.minAge && (
                  <div className='flex items-center gap-3'>
                    <Users className='w-5 h-5 text-default-400' />
                    <div>
                      <div className='font-medium'>Age Requirement</div>
                      <div className='text-sm text-default-600'>
                        {experience.minAge}+ years
                      </div>
                    </div>
                  </div>
                )}

                <div className='flex items-center gap-3'>
                  <Calendar className='w-5 h-5 text-default-400' />
                  <div>
                    <div className='font-medium'>Availability</div>
                    <div className='text-sm text-default-600'>
                      {(experience.available ?? []).join(', ')}
                    </div>
                  </div>
                </div>
              </div>

              <Divider />

              <div className='space-y-3'>
                <Button
                  as={Link}
                  className='w-full'
                  color='primary'
                  href={`/experiences/${experienceId}/book`}
                  size='lg'
                  startContent={<Calendar className='w-4 h-4' />}
                >
                  Book Now
                </Button>
              </div>
            </CardBody>
          </Card>

          {/* Additional Info */}
          <Card>
            <CardHeader>
              <h3 className='text-lg font-bold'>Good to Know</h3>
            </CardHeader>
            <CardBody className='space-y-3 text-sm'>
              {experience.seasonality && (
                <div>
                  <span className='font-medium'>Best Season: </span>
                  <span className='text-default-600'>
                    {experience.seasonality}
                  </span>
                </div>
              )}

              {experience.cancellationPolicy && (
                <div>
                  <span className='font-medium'>Cancellation: </span>
                  <span className='text-default-600'>
                    {experience.cancellationPolicy}
                  </span>
                </div>
              )}

              <div>
                <span className='font-medium'>Weather Dependent: </span>
                <span className='text-default-600'>
                  Activities may be rescheduled due to weather
                </span>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
